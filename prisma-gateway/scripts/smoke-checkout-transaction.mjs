import pg from "pg";

const { Client } = pg;
const connectionString = process.env.PRISMA_STANDBY_DIRECT_URL;
const runId = String(process.env.GITHUB_RUN_ID || process.env.PRISMA_SMOKE_RUN_ID || "local").replace(/[^A-Za-z0-9]/g, "").slice(0, 16);
if (!connectionString) throw new Error("PRISMA_STANDBY_DIRECT_URL is required");

const client = new Client({ connectionString, connectionTimeoutMillis: 10000, query_timeout: 20000 });
let transaction = false;
try {
  await client.connect();
  await client.query("BEGIN");
  transaction = true;
  const product = (await client.query(
    "SELECT id,round(price)::int AS price FROM public.products WHERE active=TRUE AND stock>0 AND price>0 ORDER BY id LIMIT 1"
  )).rows[0];
  if (!product) throw new Error("Prisma standby has no active in-stock product for a rollback-only checkout test");

  const ref = "PRISMA-SMOKE-" + runId;
  const payCode = "SMOKE-" + runId;
  const items = JSON.stringify([{ product_id: product.id, qty: 1 }]);
  const result = await client.query(
    "SELECT public.create_guest_order($1::text,$2::text,$3::text,$4::text,$5::text,$6::text,$7::text,$8::text,$9::jsonb,$10::text,$11::numeric,$12::text) AS data",
    [ref,"Prisma Rollback Smoke Test","0712345678",null,"pickup",null,null,"Rollback-only automated test",items,payCode,product.price,null]
  );
  const data = result.rows[0]?.data;
  if (!data || data.ok !== true || data.ref !== ref) {
    throw new Error("Prisma create_guest_order rollback test failed: " + String(data?.reason || "unexpected function result"));
  }
  await client.query(
    "INSERT INTO public.prisma_failover_outbox (kind,order_ref,payload) VALUES ('guest_order',$1,$2::jsonb)",
    [ref,JSON.stringify({ voucher_code:null })]
  );
  const proof = await client.query(
    "SELECT (SELECT count(*)::int FROM public.orders WHERE ref=$1) AS orders, " +
    "(SELECT count(*)::int FROM public.prisma_failover_outbox WHERE order_ref=$1 AND reconciled_at IS NULL) AS outbox",
    [ref]
  );
  if (proof.rows[0].orders !== 1 || proof.rows[0].outbox !== 1) {
    throw new Error("Prisma checkout/outbox transaction proof failed");
  }
  await client.query("ROLLBACK");
  transaction = false;
  const cleanup = await client.query(
    "SELECT (SELECT count(*)::int FROM public.orders WHERE ref=$1) AS orders, " +
    "(SELECT count(*)::int FROM public.prisma_failover_outbox WHERE order_ref=$1) AS outbox",
    [ref]
  );
  if (cleanup.rows[0].orders !== 0 || cleanup.rows[0].outbox !== 0) {
    throw new Error("Rollback-only Prisma smoke order was unexpectedly persisted");
  }
  process.stdout.write("Prisma guest checkout function and durable outbox passed a rollback-only transaction test; no order was retained.\n");
} catch (error) {
  if (transaction) {
    try { await client.query("ROLLBACK"); } catch {}
  }
  throw error;
} finally {
  try { await client.end(); } catch {}
}
