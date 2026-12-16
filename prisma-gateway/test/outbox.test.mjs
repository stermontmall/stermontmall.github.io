import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sameCheckoutOrder } from "../src/checkout-replay.js";

const worker = readFileSync("src/index.js", "utf8");
const catalog = readFileSync("scripts/sync-catalog.mjs", "utf8");
const sync = readFileSync("scripts/sync-operational.mjs", "utf8");
const reconcile = readFileSync("scripts/reconcile-orders-to-neon.mjs", "utf8");
const smoke = readFileSync("scripts/smoke-checkout-transaction.mjs", "utf8");

assert.ok(catalog.indexOf('upsertRows(target, "sellers"') < catalog.indexOf('upsertRows(target, "products"'), "seller parents must be mirrored before products that reference them");
assert.match(catalog, /Category hierarchy contains an orphan or cycle/, "catalog sync must fail closed if parent-first category traversal omits rows");

assert.match(worker, /await client\.query\("BEGIN"\)/, "Prisma checkout must run in a transaction");
assert.match(worker, /INSERT INTO public\.prisma_failover_outbox/, "successful Prisma orders must be written to the durable outbox");
assert.match(worker, /await client\.query\("COMMIT"\)/, "order and outbox must commit atomically");
assert.match(worker, /await client\.query\("ROLLBACK"\)/, "outbox failure must roll back the order");

assert.match(sync, /assertCheckoutFunctions/ , "Prisma must have matching checkout and tracking routines before failover");
for (const table of ["sales","stock_restocks","loss_logs","expenses","payment_settings","mpesa_payments","mpesa_c2b_payments","order_notifications","admin_profiles","admin_audit_log","client_quotations","service_quotes","messages","reviews"]) {
  assert.match(sync, new RegExp("\\b" + table + ": \\{"), "operational sync must include " + table);
}
assert.match(sync, /spec\.identityAlways \? " OVERRIDING SYSTEM VALUE"/, "identity-always records must preserve source IDs during replication");
assert.match(sync, /setval\(pg_get_serial_sequence/, "replicated identity/serial values must advance target sequences");
assert.match(sync, /admin_audit_log: new Set\(\["details"\]\)/, "admin audit JSON must be serialized as JSONB");
assert.match(sync, /client_quotations: new Set\(\["items"\]\)/, "quotation items JSON must be serialized as JSONB");
assert.match(sync, /mpesa_payments: new Set\(\["raw"\]\)/, "M-Pesa raw callback JSON must be serialized as JSONB");
assert.match(sync, /JSON.stringify\(row\[column\]\)/, "JSONB arrays such as orders.items must be encoded as JSON, not PostgreSQL array literals");
assert.match(sync, /CREATE TABLE IF NOT EXISTS public\.prisma_failover_outbox/, "operational sync must provision the outbox table");
assert.match(sync, /OVERRIDING SYSTEM VALUE/, "identity-always order-event IDs must be imported explicitly");
assert.match(sync, /SHARE ROW EXCLUSIVE MODE/, "sync must serialize against concurrent checkout writes");
assert.match(sync, /pg_try_advisory_xact_lock/, "operational sync must use a transaction-scoped advisory lock");
assert.match(sync, /another operational sync is already running/, "operational sync must fail closed when its advisory lock is held");
assert.match(sync, /\.concat\(\["public\\.prisma_failover_outbox"\]\)/, "dynamic table lock must include the outbox before reading pending orders");
assert.match(sync, /orders: sourceRows\.orders\.filter\(row => !pendingRefs\.has\(row\.ref\)\)/, "Neon refresh must not overwrite pending Prisma orders");
assert.match(sync, /vouchers: sourceRows\.vouchers\.filter\(row => !pendingVouchers\.has\(row\.code\)\)/, "Neon refresh must not overwrite voucher usage for pending Prisma orders");

assert.match(smoke, /ROLLBACK/, "the integration checkout test must roll back its synthetic order");
assert.match(smoke, /prisma_failover_outbox/, "the integration test must prove checkout and outbox are written together");
assert.match(smoke, /unexpectedly persisted/, "the integration test must verify no test order remains");

assert.match(reconcile, /FOR UPDATE SKIP LOCKED/, "reconciliation must claim pending outbox rows safely");
assert.match(reconcile, /ON CONFLICT \(ref\) DO NOTHING/, "order reconciliation must be idempotent by public order reference");
assert.match(reconcile, /newlyInserted && item\.payload\?\.voucher_code/, "voucher usage must be replayed only for a newly inserted order");
assert.match(reconcile, /reconciled_at=now\(\)/, "outbox rows must be marked reconciled only after Neon commit");


const replayRequest = {
  p_customer_name: "Test Customer", p_phone: "0712345678", p_email: "TEST@example.com",
  p_method: "pickup", p_county: null, p_address: null, p_notes: "Leave at desk",
  p_items: [{ product_id: "product-1", qty: 2 }, { product_id: "product-2", qty: 1 }],
  p_pay_code: " ABC12345 ", p_pay_amount: 1500, p_voucher_code: " save10 "
};
const committedOrder = {
  customer_name: "Test Customer", phone: "+254712345678", email: "test@example.com",
  method: "pickup", county: null, address: null, notes: "Leave at desk",
  items: [{ product_id: "product-2", qty: 1 }, { product_id: "product-1", qty: 2 }, { name: "Delivery fee", qty: 1 }],
  pay_code: "ABC12345", pay_amount: "1500", voucher_code: "SAVE10"
};
assert.equal(sameCheckoutOrder(committedOrder, replayRequest), true, "identical committed checkout must be safely replayable");
assert.equal(sameCheckoutOrder({ ...committedOrder, pay_code: "OTHER123" }, replayRequest), false, "different payment code must not replay");
assert.equal(sameCheckoutOrder({ ...committedOrder, items: [{ product_id: "product-1", qty: 1 }] }, replayRequest), false, "different cart must not replay");
assert.equal(sameCheckoutOrder({ ...committedOrder, phone: "+254700000000" }, replayRequest), false, "different customer phone must not replay");

console.log("Prisma failover outbox, sync protection, replay matching and Neon reconciliation guards passed.");
