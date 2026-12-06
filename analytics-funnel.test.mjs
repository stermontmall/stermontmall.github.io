import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const analytics = readFileSync("analytics.js", "utf8");
const app = readFileSync("mobile-shell/app.js", "utf8");
const checkout = readFileSync("checkout.html", "utf8");

assert.match(analytics, /window\.STMAnalytics\s*=\s*\{/);
assert.match(analytics, /window\.gtag\('event', eventName, params \|\| \{\}\)/);
assert.match(app, /track\('add_to_cart'/);
assert.match(app, /item_id: String\(sz\.rowId \|\| p\.id\)/);
assert.match(app, /track\('begin_checkout'/);
assert.match(app, /item_id: String\(i\.rowId \|\| i\.id\)/);
assert.match(checkout, /track\('order_submitted'/);
assert.doesNotMatch(checkout, /track\('purchase'/, "unverified manual Paybill orders must not be counted as purchases");
console.log("GA4 funnel events passed: add_to_cart, begin_checkout and order_submitted; no false purchase event.");
