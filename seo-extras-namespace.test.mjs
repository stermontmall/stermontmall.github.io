// Run: node seo-extras-namespace.test.mjs (no dependencies)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('./seo-extras.mjs', import.meta.url), 'utf8');
assert.ok(source.includes('http://www.google.com/schemas/sitemap-image/1.1'));
assert.ok(!source.includes('http://www.google.com/schemas/image/1.1'));
console.log('OK: Google image sitemap namespace is correct');
