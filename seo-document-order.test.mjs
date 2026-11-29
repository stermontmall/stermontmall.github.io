import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeDocumentOrder } from './seo-shell-redirect.mjs';

const head = '<head><meta charset="utf-8"><title>Product title</title><link rel="canonical" href="https://stermontarcade.co.ke/p/example.html"><meta name="robots" content="index, follow"></head>';
const malformed = head + '<!doctype html>\n<html lang="en-KE"><body><main>Product body</main></body></html>';
const fixed = normalizeDocumentOrder(malformed);
assert.ok(fixed.startsWith('<!doctype html>\n<html lang="en-KE"><head>'), 'doctype and html must precede head');
assert.ok(fixed.includes(head), 'existing head and all metadata must be preserved byte-for-byte');
assert.ok(fixed.endsWith('<body><main>Product body</main></body></html>'), 'body content must be preserved');
assert.ok(fixed.indexOf('<!doctype html>') < fixed.indexOf('<html') && fixed.indexOf('<html') < fixed.indexOf('<head>') && fixed.indexOf('<head>') < fixed.indexOf('<body>'));
assert.equal(normalizeDocumentOrder(fixed), fixed, 'normalization must be idempotent');
const valid = '<!doctype html><html lang="en"><head><title>Valid</title></head><body>OK</body></html>';
assert.equal(normalizeDocumentOrder(valid), valid, 'valid document remains unchanged');

// The production post-processing step must normalize root-level pages as well as /p/ and /c/.
const routeSource = readFileSync('seo-shell-redirect.mjs', 'utf8');
assert.match(routeSource, /export function normalizeRootHtmlDocuments\(\)/);
assert.match(routeSource, /normalizeRootHtmlDocuments\(\);/);


if (process.env.STM_CHECK_ROOT_DOCUMENT_ORDER === '1') {
  for (const file of ['index.html', 'products.html', 'cars-for-sale.html', 'fashion.html']) {
    const html = readFileSync(file, 'utf8');
    assert.match(html, /^<!doctype html>\s*<html\b[^>]*><head\b/i, file + ' must begin with doctype, html and head in order');
  }
}

console.log('SEO document-order normalization tests passed.');
