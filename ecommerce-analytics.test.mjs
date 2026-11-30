import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync('mobile-shell/app.js', 'utf8');
const checkout = readFileSync('checkout.html', 'utf8');
const analytics = readFileSync('analytics.js', 'utf8');

assert.match(analytics, /G-51B6TZQ0ZN/, 'the configured GA4 measurement must remain in place');
assert.match(app, /trackGA4\('view_item'/, 'product views must be measured');
assert.match(app, /trackGA4\('add_to_cart'/, 'cart additions must be measured');
assert.match(app, /trackGA4\('begin_checkout'/, 'checkout starts must be measured');
assert.match(checkout, /trackGA4\('begin_checkout'/, 'checkout page starts must be measured');
assert.match(checkout, /trackGA4\('order_submitted'/, 'successful order submissions must be measured');
assert.doesNotMatch(checkout, /trackGA4\('purchase'/, 'submitting an unpaid order must not be counted as a purchase');
console.log('GA4 ecommerce funnel events: PASS');
