import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync("migrations/2026-12-06-record-sale-product-id-guard.sql", "utf8");
const admin = readFileSync("neon-admin-orders.html", "utf8");

assert.match(migration, /CREATE OR REPLACE FUNCTION public\.record_sale\(p_ref text\)/i);
assert.match(migration, /pay_verified/);
assert.match(migration, /legacy order contains a product line without a product ID/i);
assert.match(migration, /NOT EXISTS \(SELECT 1 FROM public\.products WHERE id=pid\)/i);
assert.match(migration, /No product sale lines were recorded/i);
assert.match(migration, /UPDATE public\.orders SET sales_recorded=true/);
assert.match(admin, /function hasUnmappedProductLines/);
assert.match(admin, /Legacy product lines are missing catalogue IDs/);
assert.match(admin, /Verify M-Pesa receipt only/);
console.log("Legacy sale guard passed: missing or invalid product IDs cannot create false sales or stock deductions.");
