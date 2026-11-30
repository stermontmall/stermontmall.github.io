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
console.log('seo-index-order: 3 checks passed');
