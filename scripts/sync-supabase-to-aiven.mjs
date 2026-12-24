// Version 8 Supabase-to-Aiven incremental sync trigger after new product publication (2026-12-22); no sync logic changed.
// Version 8 catalogue sync trigger after Campostella 330 SC 25 ml publication (2026-12-22); no sync logic changed.
// V8 Aiven replica refresh after redirecting exact Mortein Doom LED and Moskill vaporizer duplicate slugs (2026-12-18).
// V8 Aiven sync after consolidating duplicate Bolt Original 280ml and 400ml pack URLs (2026-12-18).
// V8 Aiven replica refresh after consolidating duplicate Bolt Original 400ml pack URL (2026-12-18).
// V8 replication refresh includes pack-specific Tajiri 720 WP SEO metadata (2026-12-18).
// Version 8 Supabase-to-Aiven replication refresh requested after publishing Apron Star 42 WS, Tajiri 720 WP and Victory 72 WP (2026-12-18).
// Version 8 sync reliability update 2026-12-18: allow 120s for Aiven replica bulk catch-up queries after the prior 30s read timeout.
// Version 8 Aiven mirror requested 2026-12-18 after publishing the 10-product pest-control batch; Supabase remains source of truth.
// Version 8 sync run requested 2026-12-18 after publishing Tuta Lure Pheromone 1pc; preserve Supabase as source and Aiven stermont_replica as fallback.
import pg from "pg";

const { Client } = pg;
const SUPABASE_URL = (process.env.SUPABASE_URL || "https://wuuufrmsngawrmgxzlfm.supabase.co").replace(/\/$/, "");
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const AIVEN_SOURCE_URL = process.env.AIVEN_DATABASE_URL;
// Keep each Aiven write small: product duplicate-guard triggers can make large upserts exceed the read timeout.
const PAGE_SIZE = 100;
const BATCH_SIZE = 10;

const TABLES = [
  { table: "categories", key: ["id"], watermark: "updated_at" },
  { table: "delivery_fees", key: ["county"], watermark: "updated_at" },
  { table: "products", key: ["id"], watermark: "updated_at", immutableColumns: ["product_code"] },
  { table: "product_variants", key: ["id"], watermark: "updated_at" },
  { table: "product_slug_redirects", key: ["old_slug"], watermark: "created_at" },
  { table: "blog_posts", key: ["slug"], watermark: "synced_at" },
  { table: "publishing_rules", key: ["key"], watermark: "updated_at" },
  { table: "orders", key: ["ref"], watermark: "updated_at", protectOutbox: true, immutableColumns: ["id"] },
  { table: "order_notifications", key: ["id"], watermark: null },
  { table: "order_events", key: ["id"], watermark: "created_at", overrideIdentity: true, appendOnly: true },
  { table: "admin_profiles", key: ["email"], watermark: null },
  { table: "admin_audit_log", key: ["id"], watermark: "created_at" },
  { table: "expenses", key: ["id"], watermark: "created_at" },
  { table: "sales", key: ["id"], watermark: "sold_at" },
  { table: "stock_restocks", key: ["id"], watermark: "created_at" },
  { table: "loss_logs", key: ["id"], watermark: "created_at" },
  { table: "vouchers", key: ["id"], watermark: null },
  { table: "sellers", key: ["id"], watermark: "updated_at" },
  { table: "payment_settings", key: ["key"], watermark: null },
  { table: "advert_drafts", key: ["id"], watermark: "updated_at" },
  { table: "advert_publish_audit", key: ["id"], watermark: "created_at" },
  { table: "chat_conversations", key: ["id"], watermark: "updated_at" },
  { table: "chat_messages", key: ["id"], watermark: "created_at" },
  { table: "client_quotations", key: ["id"], watermark: "updated_at" },
  { table: "content_topics", key: ["slug"], watermark: "synced_at" },
  { table: "messages", key: ["id"], watermark: null },
  { table: "mpesa_c2b_payments", key: ["id"], watermark: "created_at" },
  { table: "mpesa_payments", key: ["id"], watermark: "updated_at" },
  { table: "reviews", key: ["id"], watermark: null },
  { table: "search_logs", key: ["id"], watermark: "created_at" },
  { table: "service_catalog", key: ["slug"], watermark: "updated_at" },
  { table: "service_posts", key: ["id"], watermark: "updated_at" },
  { table: "service_quotes", key: ["id"], watermark: null },
  { table: "mpesa_stk_requests", key: ["checkout_request_id"], watermark: "updated_at", protectOutbox: true }
];

function replicaUrl(value) {
  if (!value) throw new Error("AIVEN_DATABASE_URL is missing");
  const url = new URL(value);
  if (!["postgres:", "postgresql:"].includes(url.protocol)) throw new Error("AIVEN_DATABASE_URL is not PostgreSQL");
  if (url.pathname.replace(/^\/+/, "") === "defaultdb") url.pathname = "/stermont_replica";
  if (url.pathname.replace(/^\/+/, "") !== "stermont_replica") throw new Error("AIVEN_DATABASE_URL must identify defaultdb or stermont_replica");
  return url.toString();
}
function connectionConfig(value) {
  const url = new URL(replicaUrl(value));
  // Aiven's documented sslmode=require contract is encrypted TLS without CA
  // validation. pg 8.16 currently interprets sslmode=require as verify-full,
  // which rejects Aiven's project CA unless a separate CA bundle is supplied.
  // Remove the URL flag so it cannot override this explicit, connection-local
  // TLS setting. TLS remains mandatory; this does not disable encryption.
  url.searchParams.delete("sslmode");
  return {
    connectionString: url.toString(),
    ssl: { rejectUnauthorized: false },
    application_name: "stermont-supabase-replication"
  };
}
function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map(k => [k, stable(value[k])]));
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const time = new Date(value);
    if (Number.isFinite(time.getTime())) return time.toISOString();
  }
  return value;
}
function same(a, b) {
  return JSON.stringify(stable(a)) === JSON.stringify(stable(b));
}
function quoteIdent(value) {
  if (!/^[a-z_][a-z0-9_]*$/i.test(value)) throw new Error("Unsafe database identifier");
  return '"' + value + '"';
}
function supabaseHeaders(extra = {}) {
  return { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY, ...extra };
}
async function supabaseRequest(path, options = {}) {
  const response = await fetch(SUPABASE_URL + "/rest/v1/" + path, {
    ...options,
    headers: supabaseHeaders({ "Content-Type": "application/json", ...(options.headers || {}) })
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch {}
  if (!response.ok) {
    const error = new Error("Supabase REST " + response.status + ": " + (data?.message || data?.hint || "request failed"));
    error.status = response.status;
    throw error;
  }
  return data;
}

function parseCountRange(value) {
  const match = String(value || "").match(/\/(\d+)$/);
  if (!match) throw new Error("Supabase did not return an exact row count");
  const total = Number(match[1]);
  if (!Number.isSafeInteger(total) || total < 0) throw new Error("Supabase did not return an exact row count");
  return total;
}
async function supabaseCount(table) {
  const response = await fetch(SUPABASE_URL + "/rest/v1/" + quoteIdent(table).slice(1, -1) + "?select=*", {
    method: "HEAD",
    headers: supabaseHeaders({ Prefer: "count=exact", Range: "0-0" })
  });
  if (!response.ok) throw new Error("Supabase count check failed for " + table + " (HTTP " + response.status + ")");
  return parseCountRange(response.headers.get("content-range"));
}
async function replicaCount(client, table) {
  const result = await client.query("SELECT count(*)::bigint AS count FROM public." + quoteIdent(table));
  return Number(result.rows[0].count);
}
async function fetchRows(spec, watermark) {
  const rows = [];
  let offset = 0;
  while (true) {
    const orderColumns = [...new Set([...(spec.watermark ? [spec.watermark] : []), ...spec.key])];
    const params = new URLSearchParams({
      select: "*",
      order: orderColumns.map(column => column + ".asc").join(","),
      limit: String(PAGE_SIZE),
      offset: String(offset)
    });
    if (watermark && spec.watermark) params.set(spec.watermark, "gte." + watermark);
    const page = await supabaseRequest(spec.table + "?" + params.toString(), {
      headers: { Range: offset + "-" + (offset + PAGE_SIZE - 1) }
    });
    if (!Array.isArray(page)) throw new Error("Supabase returned a non-array for " + spec.table);
    rows.push(...page);
    if (page.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }
  return rows;
}
async function getJsonbColumns(client, tables) {
  const result = await client.query(
    "SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public' AND data_type='jsonb' AND table_name=ANY($1::text[])",
    [tables]
  );
  return new Set(result.rows.map(row => row.table_name + "." + row.column_name));
}
async function getIdentityColumns(client, tables) {
  const result = await client.query(
    "SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public' AND is_identity='YES' AND table_name=ANY($1::text[])",
    [tables]
  );
  return new Set(result.rows.map(row => row.table_name + "." + row.column_name));
}
async function getWatermark(client, table) {
  const result = await client.query("SELECT watermark FROM public.aiven_sync_state WHERE table_name=$1", [table]);
  return result.rows[0]?.watermark ? new Date(result.rows[0].watermark).toISOString() : null;
}
async function saveWatermark(client, table, watermark) {
  if (!watermark) return;
  await client.query(
    "INSERT INTO public.aiven_sync_state(table_name,watermark,last_synced_at,last_error) " +
    "VALUES ($1,$2,now(),NULL) ON CONFLICT(table_name) DO UPDATE SET " +
    "watermark=GREATEST(public.aiven_sync_state.watermark,EXCLUDED.watermark),last_synced_at=now(),last_error=NULL",
    [table, watermark]
  );
}
async function upsertBatch(client, spec, rows, jsonbColumns, identityColumns = new Set()) {
  if (!rows.length) return 0;
  let changed = 0;
  for (let start = 0; start < rows.length; start += BATCH_SIZE) {
    const batch = rows.slice(start, start + BATCH_SIZE);
    const columns = Object.keys(batch[0]);
    for (const row of batch) {
      if (JSON.stringify(Object.keys(row).sort()) !== JSON.stringify([...columns].sort())) {
        throw new Error("Inconsistent column set in " + spec.table);
      }
    }
    const names = columns.map(quoteIdent);
    const values = [];
    const tuples = batch.map(row => "(" + columns.map(column => {
      const value = row[column];
      values.push(jsonbColumns.has(spec.table + "." + column) && value != null ? JSON.stringify(value) : value);
      return "$" + values.length;
    }).join(",") + ")");
    const key = spec.key.map(quoteIdent).join(",");
    const immutableColumns = new Set([...(spec.key || []), ...(spec.immutableColumns || [])]);
    const mutable = columns.filter(column => !immutableColumns.has(column));
    let conflict;
    if (spec.appendOnly) {
      conflict = "ON CONFLICT DO NOTHING";
    } else {
      const set = mutable.map(column => quoteIdent(column) + "=EXCLUDED." + quoteIdent(column)).join(",");
      let where = "";
      if (spec.watermark) where = " WHERE EXCLUDED." + quoteIdent(spec.watermark) + " >= target." + quoteIdent(spec.watermark);
      if (spec.protectOutbox) {
        const keyColumn = spec.key[0];
        where += (where ? " AND " : " WHERE ") +
          "NOT EXISTS (SELECT 1 FROM public.aiven_failover_outbox f WHERE f.kind='" + spec.table +
          "' AND f.row_key=EXCLUDED." + quoteIdent(keyColumn) + " AND f.reconciled_at IS NULL)";
      }
      conflict = "ON CONFLICT (" + key + ") DO UPDATE SET " + set + where;
    }
    const hasIdentityColumn = columns.some(column => identityColumns.has(spec.table + "." + column));
    const overrideIdentity = spec.overrideIdentity || hasIdentityColumn;
    const sql = "INSERT INTO public." + quoteIdent(spec.table) + " AS target (" + names.join(",") + ")" + (overrideIdentity ? " OVERRIDING SYSTEM VALUE" : "") + " VALUES " +
      tuples.join(",") + " " + conflict;
    await client.query("BEGIN");
    try {
      const result = await client.query(sql, values);
      changed += result.rowCount || 0;
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }
  return changed;
}
async function remapOrderNotificationForeignKeys(client, rows) {
  if (!rows.length) return rows;
  const refs = [...new Set(rows.map(row => row.order_ref).filter(Boolean))];
  if (refs.length !== new Set(rows.map(row => row.order_ref)).size) {
    throw new Error("order_notifications contains a row without order_ref; refusing to guess its parent order");
  }
  const result = await client.query(
    "SELECT id,ref FROM public.orders WHERE ref=ANY($1::text[])",
    [refs]
  );
  const idsByRef = new Map(result.rows.map(row => [row.ref, row.id]));
  const missing = refs.filter(ref => !idsByRef.has(ref));
  if (missing.length) {
    throw new Error("Cannot sync order_notifications: Aiven is missing parent orders for order_ref(s): " + missing.slice(0, 10).join(", "));
  }
  // orders are keyed by ref in the mirror and their primary keys are immutable.
  // Rebind notification FKs to the actual Aiven order UUID instead of assuming
  // the source UUID matches a pre-existing replica row.
  return rows.map(row => ({ ...row, order_id: idsByRef.get(row.order_ref) }));
}

async function getSupabaseRow(kind, key) {
  const spec = kind === "orders"
    ? { table: "orders", key: "ref" }
    : { table: "mpesa_stk_requests", key: "checkout_request_id" };
  const params = new URLSearchParams({ select: "*", [spec.key]: "eq." + key, limit: "1" });
  const rows = await supabaseRequest(spec.table + "?" + params.toString());
  return Array.isArray(rows) ? rows[0] || null : null;
}
async function pushOutboxRow(client, item) {
  const payload = item.payload;
  if (!payload || !payload.updated_at) throw new Error("Outbox payload has no updated_at timestamp");
  const existing = await getSupabaseRow(item.kind, item.row_key);
  if (!existing) {
    try {
      await supabaseRequest(item.kind + "?on_conflict=" + (item.kind === "orders" ? "ref" : "checkout_request_id"), {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
        body: JSON.stringify(payload)
      });
    } catch (error) {
      if (error.status !== 409) throw error;
    }
    const afterInsert = await getSupabaseRow(item.kind, item.row_key);
    if (!afterInsert) throw new Error("Supabase did not accept failover row");
    if (same(afterInsert, payload)) return;
    if (new Date(payload.updated_at) <= new Date(afterInsert.updated_at)) {
      throw new Error("Supabase row is equal/newer; conflicting fields require review");
    }
  } else {
    const sourceTime = new Date(payload.updated_at).getTime();
    const targetTime = new Date(existing.updated_at).getTime();
    if (sourceTime < targetTime) throw new Error("Supabase row is newer; preserving it for manual conflict review");
    if (sourceTime === targetTime) {
      if (same(existing, payload)) return;
      throw new Error("Equal updated_at with different row data; preserving both for manual review");
    }
  }

  const keyName = item.kind === "orders" ? "ref" : "checkout_request_id";
  const params = new URLSearchParams({
    [keyName]: "eq." + item.row_key,
    updated_at: "lt." + payload.updated_at
  });
  const patched = await supabaseRequest(item.kind + "?" + params.toString(), {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(payload)
  });
  if (!Array.isArray(patched) || !patched.length) {
    const afterPatch = await getSupabaseRow(item.kind, item.row_key);
    if (!afterPatch || !same(afterPatch, payload)) throw new Error("Supabase conditional failback update did not apply");
  }
}
async function reconcileAivenWrites(client) {
  const pending = await client.query(
    "SELECT id,kind,row_key,payload FROM public.aiven_failover_outbox WHERE reconciled_at IS NULL ORDER BY id LIMIT 100"
  );
  let reconciled = 0;
  for (const item of pending.rows) {
    try {
      await pushOutboxRow(client, item);
      await client.query("UPDATE public.aiven_failover_outbox SET reconciled_at=now(),last_error=NULL WHERE id=$1", [item.id]);
      reconciled++;
    } catch (error) {
      await client.query("UPDATE public.aiven_failover_outbox SET last_error=$2 WHERE id=$1",
        [item.id, String(error?.message || error).slice(0, 500)]);
    }
  }
  const remainingResult = await client.query(
    "SELECT count(*)::bigint AS remaining FROM public.aiven_failover_outbox WHERE reconciled_at IS NULL"
  );
  const remaining = Number(remainingResult.rows[0].remaining);
  if (!Number.isSafeInteger(remaining) || remaining !== 0) {
    throw new Error("Failback blocked: " + remaining + " Aiven outbox records remain unreconciled (batch=" + pending.rowCount + ", reconciled=" + reconciled + "). Retry only after investigating failed records; do not route writes to Supabase.");
  }
  return { pending: pending.rowCount, reconciled, remaining };
}
async function assertAivenPromoted(client) {
  const result = await client.query("SELECT subname FROM pg_subscription WHERE subenabled = true");
  if (result.rows.length) {
    throw new Error("Aiven is still an active Neon logical subscriber; refusing independent Supabase writes until the subscription is disabled during a controlled promotion.");
  }
}

async function advanceSequences(client) {
  const tables = TABLES.map(spec => spec.table);
  const columns = await client.query(
    "SELECT table_name,column_name FROM information_schema.columns " +
    "WHERE table_schema='public' AND table_name=ANY($1::text[]) " +
    "AND (is_identity='YES' OR column_default LIKE 'nextval(%')",
    [tables]
  );
  let advanced = 0;
  for (const column of columns.rows) {
    const sequenceResult = await client.query(
      "SELECT pg_get_serial_sequence($1,$2) AS sequence",
      ["public." + column.table_name, column.column_name]
    );
    const sequence = sequenceResult.rows[0]?.sequence;
    if (!sequence) continue;
    const sql = "SELECT setval($1::regclass,COALESCE((SELECT max(" +
      quoteIdent(column.column_name) + ") FROM public." + quoteIdent(column.table_name) +
      "),0)+1,false)";
    await client.query(sql, [sequence]);
    advanced++;
  }
  return advanced;
}

async function main() {
  if (!SUPABASE_KEY) throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
  if (!AIVEN_SOURCE_URL) throw new Error("AIVEN_DATABASE_URL is missing");
  const client = new Client({ ...connectionConfig(AIVEN_SOURCE_URL), connectionTimeoutMillis: 10000, query_timeout: 120000 });
  const summary = { source: "supabase", target: "aiven:stermont_replica", tables: {}, failback: null };
  let currentTable = "connection/setup";
  try {
    await client.connect();
    await assertAivenPromoted(client);
    summary.failback = await reconcileAivenWrites(client);
    const tableNames = TABLES.map(x => x.table);
    const jsonbColumns = await getJsonbColumns(client, tableNames);
    const identityColumns = await getIdentityColumns(client, tableNames);
    for (const spec of TABLES) {
      currentTable = spec.table;
      const watermark = await getWatermark(client, spec.table);
      console.log("[Aiven sync] " + spec.table + ": fetching after " + (watermark || "initial full sync"));
      let rows = await fetchRows(spec, watermark);
      console.log("[Aiven sync] " + spec.table + ": fetched " + rows.length + " rows");
      if (spec.table === "order_notifications") rows = await remapOrderNotificationForeignKeys(client, rows);
      const changed = await upsertBatch(client, spec, rows, jsonbColumns, identityColumns);
      console.log("[Aiven sync] " + spec.table + ": inserted/updated " + changed + " rows");
      const latest = rows.reduce((max, row) => {
        const value = row[spec.watermark];
        if (!value) return max;
        const time = new Date(value);
        return !max || time > max ? time : max;
      }, null);
      if (latest) await saveWatermark(client, spec.table, latest.toISOString());
      const sourceRows = await supabaseCount(spec.table);
      const replicaRows = await replicaCount(client, spec.table);
      if (replicaRows < sourceRows) {
        throw new Error("Aiven replica coverage shortfall for " + spec.table + ": source=" + sourceRows + ", replica=" + replicaRows);
      }
      summary.tables[spec.table] = {
        fetched: rows.length, insertedOrUpdated: changed, sourceRows, replicaRows,
        aivenOnlyRows: Math.max(0, replicaRows - sourceRows),
        countsMatch: replicaRows === sourceRows,
        watermark: latest?.toISOString() || watermark
      };
      console.log("[Aiven sync] " + spec.table + ": source=" + sourceRows + " replica=" + replicaRows);
    }
    summary.sequencesAdvanced = await advanceSequences(client);
    await client.query("INSERT INTO public.sync_log(job,ok,detail) VALUES ($1,true,$2)",
      ["supabase_to_aiven_failover", JSON.stringify(summary)]);
    process.stdout.write(JSON.stringify({ ok: true, ...summary }) + "\n");
  } catch (error) {
    const detail = currentTable + ": " + String(error?.message || error);
    try {
      await client.query("INSERT INTO public.sync_log(job,ok,detail) VALUES ($1,false,$2)",
        ["supabase_to_aiven_failover", detail.slice(0, 1000)]);
    } catch {}
    throw new Error(detail, { cause: error });
  } finally {
    try { await client.end(); } catch {}
  }
}
export { replicaUrl, connectionConfig, stable, same, parseCountRange, getIdentityColumns, upsertBatch, remapOrderNotificationForeignKeys, pushOutboxRow, reconcileAivenWrites, assertAivenPromoted, advanceSequences, TABLES };

if (process.argv[1] && import.meta.url === new URL("file://" + process.argv[1]).href) {
  main().catch(error => {
    process.stderr.write("Supabase -> Aiven sync failed: " + (error?.message || "unknown error") + "\n");
    process.exitCode = 1;
  });
}
