import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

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
assert.match(sync, /JSON.stringify\(row\[column\]\)/, "JSONB arrays such as orders.items must be encoded as JSON, not PostgreSQL array literals");
assert.match(sync, /CREATE TABLE IF NOT EXISTS public\.prisma_failover_outbox/, "operational sync must provision the outbox table");
assert.match(sync, /OVERRIDING SYSTEM VALUE/, "identity-always order-event IDs must be imported explicitly");
assert.match(sync, /SHARE ROW EXCLUSIVE MODE/, "sync must serialize against concurrent checkout writes");
assert.match(sync, /prisma_failover_outbox IN SHARE ROW EXCLUSIVE MODE/, "sync must lock the outbox before reading pending orders");
assert.match(sync, /orders: sourceRows\.orders\.filter\(row => !pendingRefs\.has\(row\.ref\)\)/, "Neon refresh must not overwrite pending Prisma orders");
assert.match(sync, /vouchers: sourceRows\.vouchers\.filter\(row => !pendingVouchers\.has\(row\.code\)\)/, "Neon refresh must not overwrite voucher usage for pending Prisma orders");

assert.match(smoke, /ROLLBACK/, "the integration checkout test must roll back its synthetic order");
assert.match(smoke, /prisma_failover_outbox/, "the integration test must prove checkout and outbox are written together");
assert.match(smoke, /unexpectedly persisted/, "the integration test must verify no test order remains");

assert.match(reconcile, /FOR UPDATE SKIP LOCKED/, "reconciliation must claim pending outbox rows safely");
assert.match(reconcile, /ON CONFLICT \(ref\) DO NOTHING/, "order reconciliation must be idempotent by public order reference");
assert.match(reconcile, /newlyInserted && item\.payload\?\.voucher_code/, "voucher usage must be replayed only for a newly inserted order");
assert.match(reconcile, /reconciled_at=now\(\)/, "outbox rows must be marked reconciled only after Neon commit");

console.log("Prisma failover outbox, sync protection and Neon reconciliation guards passed.");
