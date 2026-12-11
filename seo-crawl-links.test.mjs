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
const product = (name, cat, robots = 'index, follow') => `<head><meta name="robots" content="${robots}"><meta name="stm-id" content="x"></head><body><nav class="bc"><a href="https://stermontarcade.co.ke/">Home</a> › <a href="/c/${cat}.html">Cat</a> › ${name}</nav><h1>${name.replace(/<[^>]*>/g, '')}</h1></body>`;
writeFileSync(join(dir, 'p', 'b-two.html'), product('B Two &amp; Co', 'cat-a'));
writeFileSync(join(dir, 'p', 'a-one.html'), product('A One', 'cat-a'));
writeFileSync(join(dir, 'p', 'romectin-1-8-ec-250ml.html'), product('Romectin 1.8 EC 250ml', 'cat-a'));
writeFileSync(join(dir, 'p', 'topcop-50-wp-1kg.html'), product('Topcop 50 WP 1kg', 'cat-a'));
writeFileSync(join(dir, 'p', 'wrapped-name.html'), product('<span>Wrapped Name</span>', 'cat-a'));
writeFileSync(join(dir, 'p', 'hidden.html'), product('Hidden', 'cat-a', 'noindex, follow'));
writeFileSync(join(dir, 'p', 'stub.html'), '<html><body>redirect stub</body></html>');
writeFileSync(join(dir, 'c', 'cat-a.html'), '<html><body><main><h1>Cat A</h1><!--stm-crawl-links--><section class="seo-links" aria-label="All products in this category"><h2>All products in this category</h2><ul><li><a href="https://stermontarcade.co.ke/p/removed-old-product.html">Removed old product</a></li></ul></section></main></body></html>');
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
assert.ok(!html.includes('removed-old-product'), 'stale crawl links are replaced from the current active catalogue');
assert.equal(html.split('<!--stm-crawl-links-->').length - 1, 1, 'category hub has exactly one refreshed crawl-link section');
assert.ok(html.includes('<a href="https://stermontarcade.co.ke/p/a-one.html">A One</a>') && html.includes('<a href="https://stermontarcade.co.ke/p/b-two.html">B Two &amp; Co</a>'));
assert.ok(html.includes('<a href="https://stermontarcade.co.ke/p/wrapped-name.html">Wrapped Name</a>'), 'wrapped breadcrumb product name falls back to the generated H1');
assert.ok(html.indexOf('/p/romectin-1-8-ec-250ml.html') < html.indexOf('/p/topcop-50-wp-1kg.html'), 'priority crawl targets lead the category links in the requested order');
assert.ok(html.indexOf('/p/topcop-50-wp-1kg.html') < html.indexOf('/p/a-one.html'), 'priority links precede the alphabetical remainder');
assert.ok(html.indexOf('/p/a-one.html') < html.indexOf('/p/b-two.html'), 'non-priority links are sorted by name');
assert.ok(!html.includes('hidden.html') && !html.includes('stub.html'), 'noindex pages and redirect stubs are not listed');
assert.ok(html.indexOf('</section>') < html.indexOf('</main>'), 'section sits inside <main>');
assert.ok(html.includes('<a href="https://stermontarcade.co.ke/p/c-moved.html">C Moved</a>'), 'product in a moved category is listed on its parent page');
assert.ok(!readFileSync(join(dir, 'c', 'cat-moved.html'), 'utf8').includes('seo-links'), 'redirect stub pages are never edited');
assert.ok(!html.includes('d-lost.html'), 'orphan product is not incorrectly added to another category');
const home = readFileSync(join(dir, 'index.html'), 'utf8');
const homeStart = home.indexOf('<section class="seo-links">');
const homeEnd = home.indexOf('</section>', homeStart);
const homeSection = homeStart >= 0 && homeEnd > homeStart ? home.slice(homeStart, homeEnd) : '';
assert.ok(homeSection.includes('<h2>Shop</h2>'), 'existing homepage SEO section is preserved');
assert.ok(homeSection.includes('<a href="https://stermontarcade.co.ke/p/d-lost.html">D Lost</a>'), 'product without a usable category or parent is linked inside homepage SEO links');
assert.equal(homeSection.split('href="https://stermontarcade.co.ke/p/d-lost.html"').length - 1, 1, 'orphan link appears once');
assert.ok(first.stdout.includes('1 otherwise-unassigned product page(s) linked from homepage SEO links'), 'homepage fallback is reported');
assert.ok(first.stdout.includes('1 stale sections replaced'), 'stale category section refresh is reported');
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
assert.match(productSource, /data-crawl-link href="\$\{crawlProductLink\(/, 'product-silo crawl anchors use canonical URLs');
assert.match(blogSource, /Products discussed in this guide/, 'blog generator creates a contextual crawl-link section');
console.log('OK: product, related-product, category and blog crawl links use canonical /p/ URLs while customer-action links retain the shell route');

const relatedDir = mkdtempSync(join(tmpdir(), 'related-fill-'));
mkdirSync(join(relatedDir, 'p'));
const relatedProduct = (name, slug, cat) => `<head><meta name="robots" content="index, follow"><meta name="stm-id" content="${slug}"><meta property="product:price:amount" content="100"><meta property="product:availability" content="in stock"></head><body><nav class="bc"><a href="/c/${cat}.html">Category</a></nav><h1>${name}</h1><div class="stk"></div></body>`;
// Seven televisions (enough to fill all six slots) plus two farm chemicals from another family.
const fixtures = [
  ['romectin-1-8-ec-250ml', 'Romectin 1.8 EC 250ml', 'crop-insecticides'],
  ['topcop-50-wp-1kg', 'Topcop 50 WP 1kg', 'fungicides'],
  ...[1, 2, 3, 4, 5, 6, 7].map(n => ['tv-' + n, 'TV ' + n, 'televisions'])
];
for (const [slug, name, cat] of fixtures) writeFileSync(join(relatedDir, 'p', slug + '.html'), relatedProduct(name, slug, cat));
const relatedRun = spawnSync(process.execPath, [resolve('seo-related-fill.mjs')], { cwd: relatedDir, encoding: 'utf8' });
assert.equal(relatedRun.status, 0, relatedRun.stderr || relatedRun.stdout);
for (let n = 1; n <= 7; n++) {
  const tvHtml = readFileSync(join(relatedDir, 'p', 'tv-' + n + '.html'), 'utf8');
  const relatedBlock = tvHtml.slice(tvHtml.indexOf('<!--stm-also-->'), tvHtml.indexOf('<div class="stk"'));
  assert.equal(relatedBlock.split('data-crawl-link href="https://stermontarcade.co.ke/p/tv-').length - 1, 6, 'same-family products fill every related slot');
  assert.ok(!/romectin|topcop/.test(relatedBlock), 'no product is forced ahead of related products');
  assert.ok(!relatedBlock.includes('/?product='), 'related-product crawl links never use customer-action URLs');
}
console.log('OK: related-fill uses canonical marked links and puts same-family products first');
// Existing product pages must refresh their marked block when a new same-family product is added.
writeFileSync(join(relatedDir, 'p', 'tv-8.html'), relatedProduct('TV 8', 'tv-8', 'televisions'));
const refreshRun = spawnSync(process.execPath, [resolve('seo-related-fill.mjs')], { cwd: relatedDir, encoding: 'utf8' });
assert.equal(refreshRun.status, 0, refreshRun.stderr || refreshRun.stdout);
const refreshedTv7 = readFileSync(join(relatedDir, 'p', 'tv-7.html'), 'utf8');
const refreshedBlock = refreshedTv7.slice(refreshedTv7.indexOf('<!--stm-also-->'), refreshedTv7.indexOf('<div class="stk"'));
assert.ok(refreshedBlock.includes('/p/tv-8.html'), 'an existing product receives a crawl link to a newly added catalogue item');
assert.equal(refreshedTv7.split('<!--stm-also-->').length - 1, 1, 'refresh does not duplicate the generated related block');
assert.equal(refreshedBlock.split('data-crawl-link href="https://stermontarcade.co.ke/p/').length - 1, 6, 'refreshed block keeps exactly six related links');



const pestBlogSource = readFileSync(resolve('seo-pest/blog-build.mjs'), 'utf8');
assert.ok(blogSource.includes('crawlProductLink(product.slug)'), 'main blog crawl-link section uses the absolute canonical /p/ helper');
assert.ok(pestBlogSource.includes("p.startsWith('/p/') ? crawlProductLink(") && pestBlogSource.includes('crawlProductLink(a.product)'), 'pest-control blog product links use absolute canonical /p/ URLs');
