import pg from "pg";

const { Client } = pg;
const ORDER_COLUMNS = [
  "id","created_at","updated_at","ref","user_id","customer_name","phone","email","method","county",
  "address","notes","items","subtotal","status","stage","handled_at","pay_code","pay_amount",
  "pay_verified","voucher_code","discount","sales_recorded","decline_reason","courier","tracking_code","eta","tracking_note"
];
const EVENT_COLUMNS = ["order_id","order_ref","stage","note","public_visible","actor_email","created_at"];
const COMPARE_COLUMNS = [
  "ref","user_id","customer_name","phone","email","method","county","address","notes","items",
  "subtotal","status","stage","pay_code","pay_amount","pay_verified","voucher_code","discount"
];

function stable(value) {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])]));
  return value;
}
function sameOrder(a, b) {
  return COMPARE_COLUMNS.every(key => JSON.stringify(stable(a[key])) === JSON.stringify(stable(b[key])));
}
async function main() {
  const prismaUrl = process.env.PRISMA_STANDBY_DIRECT_URL;
  const neonUrl = process.env.NEON_DATABASE_URL;
  if (!prismaUrl || !neonUrl) throw new Error("Required Prisma/Neon connection secrets are missing");
  const prisma = new Client({ connectionString: prismaUrl, connectionTimeoutMillis: 10000, query_timeout: 30000 });
  const neon = new Client({ connectionString: neonUrl, connectionTimeoutMillis: 10000, query_timeout: 30000 });
  try {
    await prisma.connect();
    await neon.connect();
    const outboxExists = await prisma.query("SELECT to_regclass('public.prisma_failover_outbox') IS NOT NULL AS ready");
    if (!outboxExists.rows[0].ready) {
      process.stdout.write("Prisma outbox is not provisioned yet; reconciliation will start after initial sync.\\n");
      return;
    }
    await prisma.query("BEGIN");
    const pending = (await prisma.query(
      "SELECT id,order_ref,payload FROM public.prisma_failover_outbox WHERE reconciled_at IS NULL ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 50"
    )).rows;
    if (!pending.length) {
      await prisma.query("COMMIT");
      process.stdout.write("No pending Prisma failover orders.\n");
      return;
    }

    let inserted = 0, alreadyPresent = 0, copiedEvents = 0;
    for (const item of pending) {
      const orderResult = await prisma.query(
        "SELECT " + ORDER_COLUMNS.join(",") + " FROM public.orders WHERE ref=$1",
        [item.order_ref]
      );
      const order = orderResult.rows[0];
      if (!order) throw new Error("Outbox order " + item.order_ref + " is missing from Prisma; refusing to discard its event");

      await neon.query("BEGIN");
      try {
        const existingResult = await neon.query("SELECT " + ORDER_COLUMNS.join(",") + " FROM public.orders WHERE ref=$1 FOR UPDATE", [item.order_ref]);
        let targetOrder = existingResult.rows[0];
        let newlyInserted = false;
        if (targetOrder) {
          if (!sameOrder(targetOrder, order)) throw new Error("Order reference conflict during Prisma reconciliation: " + item.order_ref);
          alreadyPresent++;
        } else {
          const values = ORDER_COLUMNS.map(column => order[column]);
          const placeholders = values.map((_, index) => "$" + (index + 1));
          const result = await neon.query(
            "INSERT INTO public.orders (" + ORDER_COLUMNS.join(",") + ") VALUES (" + placeholders.join(",") + ") ON CONFLICT (ref) DO NOTHING RETURNING id",
            values
          );
          if (result.rowCount === 1) {
            newlyInserted = true;
            inserted++;
            targetOrder = { id: result.rows[0].id };
          } else {
            const raced = await neon.query("SELECT " + ORDER_COLUMNS.join(",") + " FROM public.orders WHERE ref=$1 FOR UPDATE", [item.order_ref]);
            targetOrder = raced.rows[0];
            if (!targetOrder || !sameOrder(targetOrder, order)) throw new Error("Concurrent order-reference conflict during Prisma reconciliation: " + item.order_ref);
            alreadyPresent++;
          }
        }

        if (newlyInserted && item.payload?.voucher_code) {
          await neon.query("UPDATE public.vouchers SET uses=uses+1 WHERE code=$1", [item.payload.voucher_code]);
        }

        const events = (await prisma.query(
          "SELECT " + EVENT_COLUMNS.join(",") + " FROM public.order_events WHERE order_ref=$1 ORDER BY created_at,id",
          [item.order_ref]
        )).rows;
        for (const event of events) {
          const values = [targetOrder.id,event.order_ref,event.stage,event.note,event.public_visible,event.actor_email,event.created_at];
          const result = await neon.query(
            "INSERT INTO public.order_events (order_id,order_ref,stage,note,public_visible,actor_email,created_at) " +
            "SELECT $1,$2,$3,$4,$5,$6,$7 WHERE NOT EXISTS (" +
            "SELECT 1 FROM public.order_events WHERE order_ref=$2 AND stage=$3 AND created_at=$7)",
            values
          );
          copiedEvents += result.rowCount;
        }
        await neon.query("COMMIT");
        await prisma.query("UPDATE public.prisma_failover_outbox SET reconciled_at=now(),last_error=NULL WHERE id=$1", [item.id]);
      } catch (error) {
        await neon.query("ROLLBACK");
        throw error;
      }
    }
    await prisma.query("COMMIT");
    process.stdout.write(JSON.stringify({ ok:true, pending:pending.length, inserted, alreadyPresent, copiedEvents }) + "\n");
  } catch (error) {
    try { await prisma.query("ROLLBACK"); } catch {}
    throw error;
  } finally {
    try { await prisma.end(); } catch {}
    try { await neon.end(); } catch {}
  }
}
main().catch(error => {
  process.stderr.write("Prisma order reconciliation failed: " + (error?.message || "unknown error") + "\n");
  process.exitCode = 1;
});
