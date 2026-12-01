// Run: node seo-index-order.test.mjs
import assert from 'node:assert/strict';
import { prioritise } from './seo-index-order.mjs';

const urls = ['https://example.test/new', 'https://example.test/old', 'https://example.test/missing', 'https://example.test/middle'];
const checked = new Map([
  ['https://example.test/new', '2026-11-30T10:00:00Z'],
  ['https://example.test/old', '2026-11-01T10:00:00Z'],
  ['https://example.test/middle', '2026-11-15T10:00:00Z'],
]);

assert.deepEqual(prioritise(urls, checked, 4), [
  'https://example.test/missing',
  'https://example.test/old',
  'https://example.test/middle',
  'https://example.test/new',
]);
assert.deepEqual(prioritise(urls, checked, 2), [
  'https://example.test/missing',
  'https://example.test/old',
]);
assert.deepEqual(urls, [
  'https://example.test/new',
  'https://example.test/old',
  'https://example.test/missing',
  'https://example.test/middle',
], 'prioritisation must not mutate the sitemap URL list');
const lastmod = new Map([
  ['https://example.test/new', '2026-12-01'],
  ['https://example.test/old', '2026-11-20'],
  ['https://example.test/middle', '2026-11-15'],
  ['https://example.test/missing', '2026-12-01'],
]);
assert.deepEqual(prioritise(urls, checked, 4, lastmod), [
  'https://example.test/new',
  'https://example.test/missing',
  'https://example.test/old',
  'https://example.test/middle',
], 'newer sitemap lastmod must take priority over older inspection timestamps');
assert.deepEqual(prioritise(urls, checked, 2, lastmod), [
  'https://example.test/new',
  'https://example.test/missing',
]);
assert.deepEqual(prioritise(urls, checked, 4), [
  'https://example.test/missing',
  'https://example.test/old',
  'https://example.test/middle',
  'https://example.test/new',
], 'legacy calls without lastmod retain unchecked/oldest-first behavior');
console.log('seo-index-order: 6 checks passed');
