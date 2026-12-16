import pg from "pg";
import { createHash } from "node:crypto";

const { Client } = pg;
const TABLES = {
  sellers: {
    columns: ["id","name","email","phone","active","created_at","updated_at"],
    key: ["id"], order: "id"
  },
  product_variants: {
    columns: ["id","product_id","sku","pack_size","price","cost","stock_qty","image_url","sort_order","is_default","created_at","updated_at"],
    key: ["id"], order: "product_id,sort_order,id"
  },
  delivery_fees: {
    columns: ["county","region","fee","eta","active","sort","updated_at"],
    key: ["county"], order: "sort,county"
  },
  vouchers: {
    columns: ["id","code","discount_type","discount_value","min_subtotal","max_discount","phone_suffix","starts_at","expires_at","max_uses","uses","active","created_at","kind","value","min_order","used_count","public_offer","note","created_by","first_order_only"],
    key: ["id"], order: "id"
  },
  orders: {
    columns: ["id","created_at","updated_at","ref","user_id","customer_name","phone","email","method","county","address","notes","items","subtotal","status","stage","handled_at","pay_code","pay_amount","pay_verified","voucher_code","discount","sales_recorded","decline_reason","courier","tracking_code","eta","tracking_note"],
    key: ["ref"], order: "created_at,ref", preserve: ["id"]
  },
  order_events: {
    columns: ["id","order_id","order_ref","stage","note","public_visible","actor_email","created_at"],
    key: ["id"], order: "created_at,id"
  }
};

const JSON_COLUMNS = { orders: new Set(["items"]) };

function stable(value) {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map(k => [k, stable(value[k])]));
  return value;
}
function fingerprint(rows) {
  const hash = createHash("sha256");
  for (const row of rows) hash.update(JSON.stringify(stable(row)) + "\n");
  return hash.digest("hex");
}
async function assertCheckoutFunctions(client, label) {
  const result = await client.query(
    "SELECT p.proname,pg_get_function_identity_arguments(p.oid) AS arguments,pg_get_function_result(p.oid) AS result " +
    "FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace " +
    "WHERE n.nspname='public' AND p.proname=ANY($1::text[]) ORDER BY p.proname",
    [["create_guest_order","track_order"]]
  );
  const actual = result.rows.map(row => row.proname + "(" + row.arguments + ")->" + row.result);
  const expected = [
    "create_guest_order(p_ref text, p_customer_name text, p_phone text, p_email text, p_method text, p_county text, p_address text, p_notes text, p_items jsonb, p_pay_code text, p_pay_amount numeric, p_voucher_code text)->jsonb",
    "track_order(p_ref text, p_phone text)->jsonb"
  ];
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(label + " checkout/tracking SQL routines are missing or have unexpected signatures; refusing to enable failover");
  }
}
async function assertColumns(client, table, expected) {
  const result = await client.query("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position", [table]);
  const actual = result.rows.map(row => row.column_name);
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error("Schema mismatch for public." + table + "; refusing operational sync");
}
async function upsertRows(client, table, rows, spec) {
  if (!rows.length) return;
  const columns = spec.columns;
  const mutable = columns.filter(column => !spec.key.includes(column) && !(spec.preserve || []).includes(column));
  for (let start = 0; start < rows.length; start += 100) {
    const batch = rows.slice(start, start + 100);
    const values = [];
    const tuples = batch.map(row => "(" + columns.map(column => {
      const value = JSON_COLUMNS[table]?.has(column) && row[column] != null
        ? JSON.stringify(row[column])
        : row[column];
      values.push(value);
      return "$" + values.length;
    }).join(",") + ")");
    const conflict = spec.key.join(", ");
    const action = mutable.length
      ? "DO UPDATE SET " + mutable.map(column => column + "=EXCLUDED." + column).join(", ")
      : "DO NOTHING";
    const identityOverride = table === "order_events" ? " OVERRIDING SYSTEM VALUE" : "";
    await client.query("INSERT INTO public." + table + " (" + columns.join(",") + ")" + identityOverride + " VALUES " +
      tuples.join(",") + " ON CONFLICT (" + conflict + ") " + action, values);
  }
}
async function selectByKeys(client, table, spec, keys) {
  if (!keys.length) return [];
  const key = spec.key[0];
  const result = await client.query("SELECT " + spec.columns.join(",") + " FROM public." + table +
    " WHERE " + key + " = ANY($1::" + (["id"].includes(key) && table !== "orders" ? (table === "order_events" ? "bigint[]" : "uuid[]") : "text[]") + ") ORDER BY " + spec.order, [keys]);
  return result.rows;
}

async function main() {
  const sourceUrl = process.env.NEON_DATABASE_URL;
  const targetUrl = process.env.PRISMA_STANDBY_DIRECT_URL;
  if (!sourceUrl || !targetUrl) throw new Error("Required Neon/Prisma connection secrets are missing");
  const source = new Client({ connectionString: sourceUrl, connectionTimeoutMillis: 10000, query_timeout: 30000 });
  const target = new Client({ connectionString: targetUrl, connectionTimeoutMillis: 10000, query_timeout: 30000 });
  try {
    await source.connect();
    await target.connect();
    await assertCheckoutFunctions(source, 'Neon source');
    await assertCheckoutFunctions(target, 'Prisma standby');
    await target.query(`CREATE TABLE IF NOT EXISTS public.prisma_failover_outbox (
      id BIGSERIAL PRIMARY KEY,
      kind TEXT NOT NULL,
      order_ref TEXT NOT NULL UNIQUE,
      payload JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      reconciled_at TIMESTAMPTZ,
      last_error TEXT
    )`);
    await target.query("CREATE INDEX IF NOT EXISTS prisma_failover_outbox_pending_idx ON public.prisma_failover_outbox (id) WHERE reconciled_at IS NULL");

    await source.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const sourceRows = {};
    for (const [table, spec] of Object.entries(TABLES)) {
      sourceRows[table] = (await source.query("SELECT " + spec.columns.join(",") + " FROM public." + table + " ORDER BY " + spec.order)).rows;
    }
    for (const [table, spec] of Object.entries(TABLES)) await assertColumns(target, table, spec.columns);
    await target.query("BEGIN");
    try {
      const triggerTables = ["orders","vouchers"];
      await target.query("LOCK TABLE public.sellers,public.product_variants,public.delivery_fees,public.vouchers,public.orders,public.order_events,public.prisma_failover_outbox IN SHARE ROW EXCLUSIVE MODE");
      const pending = (await target.query("SELECT order_ref,payload FROM public.prisma_failover_outbox WHERE reconciled_at IS NULL ORDER BY id")).rows;
      const pendingRefs = new Set(pending.map(row => row.order_ref));
      const pendingVouchers = new Set(pending.map(row => row.payload?.voucher_code).filter(Boolean));
      const rows = {
        ...sourceRows,
        orders: sourceRows.orders.filter(row => !pendingRefs.has(row.ref)),
        order_events: sourceRows.order_events.filter(row => !pendingRefs.has(row.order_ref)),
        vouchers: sourceRows.vouchers.filter(row => !pendingVouchers.has(row.code))
      };
      const disabled = await target.query(
        "SELECT count(*)::int AS count FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=ANY($1::text[]) AND NOT t.tgisinternal AND t.tgenabled='D'",
        [triggerTables]
      );
      if (disabled.rows[0].count !== 0) throw new Error("A target operational-table user trigger is already disabled");
      for (const table of triggerTables) await target.query("ALTER TABLE public." + table + " DISABLE TRIGGER USER");

      await upsertRows(target, "sellers", rows.sellers, TABLES.sellers);
      await upsertRows(target, "product_variants", rows.product_variants, TABLES.product_variants);
      await upsertRows(target, "delivery_fees", rows.delivery_fees, TABLES.delivery_fees);
      await upsertRows(target, "vouchers", rows.vouchers, TABLES.vouchers);
      await upsertRows(target, "orders", rows.orders, TABLES.orders);
      await upsertRows(target, "order_events", rows.order_events, TABLES.order_events);

      const sellerIds = sourceRows.sellers.map(row => row.id);
      const counties = sourceRows.delivery_fees.map(row => row.county);
      const voucherCodes = sourceRows.vouchers.map(row => row.code);
      const productVariantIds = sourceRows.product_variants.map(row => row.id);
      await target.query("UPDATE public.sellers SET active=FALSE WHERE NOT (id=ANY($1::uuid[])) AND active=TRUE", [sellerIds]);
      await target.query("UPDATE public.delivery_fees SET active=FALSE WHERE NOT (county=ANY($1::text[])) AND active=TRUE", [counties]);
      await target.query("UPDATE public.vouchers SET active=FALSE WHERE NOT (code=ANY($1::text[])) AND NOT (code=ANY($2::text[])) AND active=TRUE", [voucherCodes, [...pendingVouchers]]);
      await target.query("UPDATE public.product_variants SET stock_qty=0 WHERE NOT (id=ANY($1::uuid[])) AND stock_qty<>0", [productVariantIds]);

      for (const table of triggerTables) await target.query("ALTER TABLE public." + table + " ENABLE TRIGGER USER");
      await target.query(
        "SELECT setval(pg_get_serial_sequence('public.order_events','id'),COALESCE(max(id),1),count(*)>0) FROM public.order_events"
      );
      const triggerCheck = await target.query(
        "SELECT count(*)::int AS count FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=ANY($1::text[]) AND NOT t.tgisinternal AND t.tgenabled='D'",
        [triggerTables]
      );
      if (triggerCheck.rows[0].count !== 0) throw new Error("One or more operational user triggers remain disabled");

      const keyColumn = { sellers:"id", product_variants:"id", delivery_fees:"county", vouchers:"id", orders:"ref", order_events:"id" };
      const keyType = { sellers:"uuid[]", product_variants:"uuid[]", delivery_fees:"text[]", vouchers:"uuid[]", orders:"text[]", order_events:"bigint[]" };
      const verified = {};
      for (const [table, spec] of Object.entries(TABLES)) {
        const keys = rows[table].map(row => row[keyColumn[table]]);
        let actual = [];
        if (keys.length) {
          const result = await target.query("SELECT " + spec.columns.join(",") + " FROM public." + table +
            " WHERE " + keyColumn[table] + "=ANY($1::" + keyType[table] + ") ORDER BY " + spec.order, [keys]);
          actual = result.rows;
        }
        if (actual.length !== rows[table].length || fingerprint(actual) !== fingerprint(rows[table])) {
          throw new Error("Prisma operational verification mismatch for " + table);
        }
        verified[table] = { rows: actual.length, fingerprint: fingerprint(actual) };
      }
      await target.query("COMMIT");
      await source.query("COMMIT");
      process.stdout.write(JSON.stringify({
        ok:true, source:"neon", target:"prisma", pendingPrismaOrders:pendingRefs.size,
        copied:Object.fromEntries(Object.entries(rows).map(([table,list])=>[table,list.length])),
        verified
      }) + "\n");
    } catch (error) {
      await target.query("ROLLBACK");
      throw error;
    }
  } finally {
    try { await source.end(); } catch {}
    try { await target.end(); } catch {}
  }
}
main().catch(error => {
  process.stderr.write("Prisma operational sync failed: " + (error?.message || "unknown error") + "\n");
  process.exitCode = 1;
});
