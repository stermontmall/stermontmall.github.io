import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const links = require('./product-links.js');
const shellProductLink = links.shellProductLink || links;

test('customer action links retain the mobile-shell route', () => {
  assert.equal(shellProductLink('romectin-1-8-ec-250ml'), 'https://stermontarcade.co.ke/?product=romectin-1-8-ec-250ml');
});

test('crawl links resolve to the canonical indexable product page', () => {
  assert.equal(links.crawlProductLink('romectin-1-8-ec-250ml'), 'https://stermontarcade.co.ke/p/romectin-1-8-ec-250ml.html');
  assert.equal(links.crawlProductLink('topcop-50-wp-1kg'), 'https://stermontarcade.co.ke/p/topcop-50-wp-1kg.html');
  assert.equal(links.crawlProductLink(''), 'https://stermontarcade.co.ke/');
});

test('product and related-product generators use canonical crawl links, not customer links', () => {
  const product = readFileSync('generate-products.mjs', 'utf8');
  const related = readFileSync('seo-related-fill.mjs', 'utf8');
  assert.match(product, /data-crawl-link href="\$\{crawlProductLink\(/);
  assert.match(related, /href="\$\{crawlProductLink\(/);
  assert.doesNotMatch(related, /href="\$\{shellProductLink\(/);
  assert.match(related, /romectin-1-8-ec-250ml\.html/);
  assert.match(related, /topcop-50-wp-1kg\.html/);
});

test('category and blog crawl generators emit canonical /p/ anchors', () => {
  const category = readFileSync('seo-crawl-links.mjs', 'utf8');
  const blog = readFileSync('blog-build.mjs', 'utf8');
  assert.ok(category.includes('href: `/p/${f}`'));
  assert.match(blog, /Products discussed in this guide/);
  assert.match(blog, /href="\/p\/'/);
});
