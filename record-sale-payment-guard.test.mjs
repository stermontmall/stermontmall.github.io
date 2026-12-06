import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync("migrations/2026-12-06-record-sale-payment-guard.sql", "utf8");
const admin = readFileSync("neon-admin-orders.html", "utf8");

assert.match(migration, /CREATE OR REPLACE FUNCTION public\.record_sale\(p_ref text\)/i);
assert.match(migration, /IF NOT coalesce\(o\.pay_verified,false\) THEN[\s\S]*Payment must be verified before recording a sale/i);
assert.match(migration, /IF o\.status<>'paid' THEN/i);
assert.match(migration, /IF o\.sales_recorded THEN[\s\S]*already_recorded/i);
assert.match(migration, /ON CONFLICT\(order_ref,product_id\) DO NOTHING/i);
assert.match(migration, /public\.is_store_admin\(\)/i);
assert.ok(admin.includes("rpc/record_sale"));
assert.match(admin, /Payment verification is missing/);
console.log("Sale recording guard passed: verified M-Pesa only, staff-only, idempotent sale and stock updates.");
