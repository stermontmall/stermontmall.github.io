// Test for seo-crawl-links.mjs: runs the script in a temporary folder with two products and one category page.
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const script = resolve('seo-crawl-links.mjs');
const dir = mkdtempSync(join(tmpdir(), 'crawl-links-'));
mkdirSync(join(dir, 'p')); mkdirSync(join(dir, 'c'));
const product = (name, cat, robots = 'index, follow') => `<head><meta name="robots" content="${robots}"><meta name="stm-id" content="x"></head><body><nav class="bc"><a href="https://stermontarcade.co.ke/">Home</a> › <a href="/c/${cat}.html">Cat</a> › ${name}</nav></body>`;
writeFileSync(join(dir, 'p', 'b-two.html'), product('B Two &amp; Co', 'cat-a'));
writeFileSync(join(dir, 'p', 'a-one.html'), product('A One', 'cat-a'));
writeFileSync(join(dir, 'p', 'romectin-1-8-ec-250ml.html'), product('Romectin 1.8 EC 250ml', 'cat-a'));
writeFileSync(join(dir, 'p', 'topcop-50-wp-1kg.html'), product('Topcop 50 WP 1kg', 'cat-a'));
writeFileSync(join(dir, 'p', 'hidden.html'), product('Hidden', 'cat-a', 'noindex, follow'));
writeFileSync(join(dir, 'p', 'stub.html'), '<html><body>redirect stub</body></html>');
writeFileSync(join(dir, 'c', 'cat-a.html'), '<html><body><main><h1>Cat A</h1></main></body></html>');
// A moved category (redirect stub, no <main>) falls back to its parent; a stub with no parent is reported, never silently dropped.
const stubPage = '<html><head><meta name="robots" content="noindex, follow"></head><body><p>This category has moved.</p></body></html>';
writeFileSync(join(dir, 'p', 'c-moved.html'), product('C Moved', 'cat-moved'));
writeFileSync(join(dir, 'c', 'cat-moved.html'), stubPage);
writeFileSync(join(dir, 'p', 'd-lost.html'), product('D Lost', 'cat-lost'));
writeFileSync(join(dir, 'c', 'cat-lost.html'), stubPage);
writeFileSync(join(dir, 'category-parent-map.json'), JSON.stringify({ 'cat-moved': 'cat-a' }));
writeFileSync(join(dir, 'index.html'), '<!-- seo-links:start --><section class="seo-links"><h2>Shop</h2></section><!-- seo-links:end -->');

const run = () => spawnSync(process.execPath, [script], { cwd: dir, encoding: 'utf8' });
const first = run();
assert.equal(first.status, 0, first.stderr);
const html = readFileSync(join(dir, 'c', 'cat-a.html'), 'utf8');
assert.ok(html.includes('<section class="seo-links"'), 'category page gets an seo-links section');
assert.ok(html.includes('<a href="/p/a-one.html">A One</a>') && html.includes('<a href="/p/b-two.html">B Two &amp; Co</a>'));
assert.ok(html.indexOf('/p/romectin-1-8-ec-250ml.html') < html.indexOf('/p/topcop-50-wp-1kg.html'), 'priority crawl targets lead the category links in the requested order');
assert.ok(html.indexOf('/p/topcop-50-wp-1kg.html') < html.indexOf('/p/a-one.html'), 'priority links precede the alphabetical remainder');
assert.ok(html.indexOf('/p/a-one.html') < html.indexOf('/p/b-two.html'), 'non-priority links are sorted by name');
assert.ok(!html.includes('hidden.html') && !html.includes('stub.html'), 'noindex pages and redirect stubs are not listed');
assert.ok(html.indexOf('</section>') < html.indexOf('</main>'), 'section sits inside <main>');
assert.ok(html.includes('<a href="/p/c-moved.html">C Moved</a>'), 'product in a moved category is listed on its parent page');
assert.ok(!readFileSync(join(dir, 'c', 'cat-moved.html'), 'utf8').includes('seo-links'), 'redirect stub pages are never edited');
assert.ok(!html.includes('d-lost.html'), 'orphan product is not incorrectly added to another category');
const home = readFileSync(join(dir, 'index.html'), 'utf8');
const homeStart = home.indexOf('<section class="seo-links">');
const homeEnd = home.indexOf('</section>', homeStart);
const homeSection = homeStart >= 0 && homeEnd > homeStart ? home.slice(homeStart, homeEnd) : '';
assert.ok(homeSection.includes('<h2>Shop</h2>'), 'existing homepage SEO section is preserved');
assert.ok(homeSection.includes('<a href="/p/d-lost.html">D Lost</a>'), 'product without a usable category or parent is linked inside homepage SEO links');
assert.equal(homeSection.split('href="/p/d-lost.html"').length - 1, 1, 'orphan link appears once');
assert.ok(first.stdout.includes('1 otherwise-unassigned product page(s) linked from homepage SEO links'), 'homepage fallback is reported');
run();
assert.equal(readFileSync(join(dir, 'c', 'cat-a.html'), 'utf8'), html, 'second run leaves category output unchanged');
assert.equal(readFileSync(join(dir, 'index.html'), 'utf8'), home, 'second run leaves homepage output unchanged');
console.log('OK: seo-crawl-links adds category and homepage SEO links, avoids duplicates, and is safe to run twice');

const productLinks = createRequire(import.meta.url)('./product-links.js');
const shellProductLink = productLinks.shellProductLink || productLinks;
assert.equal(shellProductLink('romectin-1-8-ec-250ml'), 'https://stermontarcade.co.ke/?product=romectin-1-8-ec-250ml', 'customer-action URLs retain the shell route');
assert.equal(productLinks.crawlProductLink('romectin-1-8-ec-250ml'), 'https://stermontarcade.co.ke/p/romectin-1-8-ec-250ml.html', 'crawl URL uses canonical /p/ path');
assert.equal(productLinks.crawlProductLink('topcop-50-wp-1kg'), 'https://stermontarcade.co.ke/p/topcop-50-wp-1kg.html', 'second underlinked product uses canonical /p/ path');
const relatedSource = readFileSync(resolve('seo-related-fill.mjs'), 'utf8');
const productSource = readFileSync(resolve('generate-products.mjs'), 'utf8');
const blogSource = readFileSync(resolve('blog-build.mjs'), 'utf8');
assert.match(relatedSource, /data-crawl-link href="\$\{crawlProductLink\(/, 'related-product links are marked canonical crawl URLs');
assert.match(relatedSource, /romectin-1-8-ec-250ml\.html/, 'Romectin is prioritized for incoming links');
assert.match(relatedSource, /topcop-50-wp-1kg\.html/, 'Topcop is prioritized for incoming links');
assert.match(productSource, /data-crawl-link href="\$\{crawlProductLink\(/, 'product-silo crawl anchors use canonical URLs');
assert.match(blogSource, /Products discussed in this guide/, 'blog generator creates a contextual crawl-link section');
assert.match(blogSource, /href="\/p\/'/, 'blog crawl-link section points to canonical /p/ URLs');
console.log('OK: product, related-product, category and blog crawl links use canonical /p/ URLs while customer-action links retain the shell route');

const relatedDir = mkdtempSync(join(tmpdir(), 'related-fill-'));
mkdirSync(join(relatedDir, 'p'));
const relatedProduct = (name, slug) => `<head><meta name="robots" content="index, follow"><meta name="stm-id" content="${slug}"><meta property="product:price:amount" content="100"><meta property="product:availability" content="in stock"></head><body><nav class="bc"><a href="/c/cat-a.html">Category</a></nav><h1>${name}</h1><div class="stk"></div></body>`;
for (const [slug, name] of [
  ['romectin-1-8-ec-250ml', 'Romectin 1.8 EC 250ml'],
  ['topcop-50-wp-1kg', 'Topcop 50 WP 1kg'],
  ['regular-product-a', 'Regular Product A'],
  ['regular-product-b', 'Regular Product B']
]) writeFileSync(join(relatedDir, 'p', slug + '.html'), relatedProduct(name, slug));
const relatedRun = spawnSync(process.execPath, [resolve('seo-related-fill.mjs')], { cwd: relatedDir, encoding: 'utf8' });
assert.equal(relatedRun.status, 0, relatedRun.stderr || relatedRun.stdout);
const regularHtml = readFileSync(join(relatedDir, 'p', 'regular-product-a.html'), 'utf8');
const relatedBlock = regularHtml.slice(regularHtml.indexOf('<!--stm-also-->'), regularHtml.indexOf('<div class="stk"'));
assert.ok(relatedBlock.includes('data-crawl-link href="https://stermontarcade.co.ke/p/romectin-1-8-ec-250ml.html"'), 'related-fill marks Romectin as a canonical crawl link');
assert.ok(relatedBlock.includes('data-crawl-link href="https://stermontarcade.co.ke/p/topcop-50-wp-1kg.html"'), 'related-fill marks Topcop as a canonical crawl link');
assert.ok(relatedBlock.indexOf('/p/romectin-1-8-ec-250ml.html') < relatedBlock.indexOf('/p/topcop-50-wp-1kg.html'), 'priority product links lead the related list');
assert.ok(!relatedBlock.includes('/?product='), 'related-product crawl links never use customer-action URLs');
console.log('OK: related-fill executes with canonical marked links and prioritizes Romectin and Topcop');


