// Run: node stock-report.test.mjs (no external dependencies or database access)
import assert from 'node:assert/strict';
import { fetchActiveProducts, renderStockReport, summarizeStock } from './stock-report.mjs';

const calls = [];
const mockFetch = async (url, options = {}) => {
  calls.push({ url, headers: options.headers || {} });
  if (url.endsWith('/token/anonymous')) return { ok: true, json: async () => ({ token: 'test-anonymous-token' }) };
  if (url.includes('/products?')) return { ok: true, json: async () => [{ name: 'Neon test product', stock: 2, low_at: 3, categories: { name: 'Agrovet' } }] };
  throw new Error('Unexpected URL: ' + url);
};
const fetched = await fetchActiveProducts(mockFetch);
assert.equal(fetched.length, 1);
assert.equal(fetched[0].category, 'Agrovet');
assert.equal(calls[1].headers.Authorization, 'Bearer test-anonymous-token');
assert.ok(calls[1].url.includes('active=eq.true'));
assert.ok(calls[1].url.includes('limit=200&offset=0'));
await assert.rejects(() => fetchActiveProducts(async url => url.endsWith('/token/anonymous')
  ? { ok: true, json: async () => ({ token: 'test-token' }) }
  : { ok: true, json: async () => [] }), /no active products/);

const rows = [
  { name: 'Out of stock product', stock: 0, low_at: 5, category: 'Pest Control' },
  { name: 'Below custom threshold', stock: '2', low_at: 3, variant_label: '100ml', category: 'Agrovet' },
  { name: 'Below default threshold', stock: 4, low_at: null, unit: '1L' },
  { name: 'Healthy product', stock: 12, low_at: 5 },
  { name: 'Untracked product', stock: null }
];
const summary = summarizeStock(rows);
assert.equal(summary.active, 5);
assert.equal(summary.tracked, 4);
assert.equal(summary.untracked, 1);
assert.equal(summary.soldOut.length, 1);
assert.equal(summary.low.length, 2);
assert.equal(summary.items, 3);
assert.equal(summary.low[0].name, 'Below custom threshold');
assert.equal(summary.low[1].name, 'Below default threshold');
const report = renderStockReport(summary, '2026-12-12');
assert.match(report, /Stock report 2026-12-12/);
assert.match(report, /5 active products \(4 with stock counts; 1 not tracked\)/);
assert.match(report, /Out of stock product/);
assert.match(report, /Below custom threshold · 100ml — Agrovet: \*\*2\*\* left \(threshold 3\)/);
assert.match(report, /Below default threshold · 1L: \*\*4\*\* left \(threshold 5\)/);
assert.match(renderStockReport({ active: 2, tracked: 2, untracked: 0, soldOut: [], low: [], items: 0 }, '2026-12-12'), /Everything with a stock count is within its configured stock threshold/);
assert.equal(summarizeStock([]).items, 0);
console.log('OK: stock report classification and rendering tests passed.');
