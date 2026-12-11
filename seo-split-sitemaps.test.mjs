import assert from 'node:assert/strict';
import { buildSplitSitemaps, renderUrlset, renderSitemapIndex, SITEMAP_CHILDREN } from './seo-split-sitemaps.mjs';

const site = 'https://stermontarcade.co.ke';
const xml = '<?xml version="1.0"?>' +
  '<urlset>' +
  '<url><loc>' + site + '/</loc><lastmod>2026-12-11</lastmod></url>' +
  '<url><loc>' + site + '/p/demo-product.html</loc><lastmod>2026-12-10</lastmod></url>' +
  '<url><loc>' + site + '/c/demo-category.html</loc><lastmod>2026-12-09</lastmod></url>' +
  '<url><loc>' + site + '/blog/demo-guide.html</loc><lastmod>2026-12-08</lastmod></url>' +
  '<url><loc>' + site + '/p/old-redirect.html</loc><lastmod>2026-12-08</lastmod></url>' +
  '<url><loc>' + site + '/c/noindex.html</loc><lastmod>2026-12-08</lastmod></url>' +
  '<url><loc>' + site + '/p/missing.html</loc><lastmod>2026-12-08</lastmod></url>' +
  '<url><loc>' + site + '/p/query.html?sort=price</loc><lastmod>2026-12-08</lastmod></url>' +
  '<url><loc>https://stermontmall.github.io/p/wrong-host.html</loc><lastmod>2026-12-08</lastmod></url>' +
  '</urlset>';
const html = {
  'index.html': '<link rel="canonical" href="' + site + '/">',
  'p/demo-product.html': '<link rel="canonical" href="' + site + '/p/demo-product.html">',
  'c/demo-category.html': '<link rel="canonical" href="' + site + '/c/demo-category.html">',
  'blog/demo-guide.html': '<link rel="canonical" href="' + site + '/blog/demo-guide.html">',
  'p/old-redirect.html': '<meta http-equiv="refresh" content="0;url=/p/demo-product.html"><link rel="canonical" href="' + site + '/p/old-redirect.html">',
  'c/noindex.html': '<meta name="robots" content="noindex,follow"><link rel="canonical" href="' + site + '/c/noindex.html">'
};
const split = buildSplitSitemaps(xml, {
  site,
  exists: path => Object.hasOwn(html, path),
  read: path => html[path]
});
assert.equal(split.products.length, 1);
assert.equal(split.categories.length, 1);
assert.equal(split.static.length, 2);
assert.equal(split.products[0].loc, site + '/p/demo-product.html');
assert.equal(split.categories[0].loc, site + '/c/demo-category.html');
assert.ok(renderUrlset(split.products).includes('<lastmod>2026-12-10</lastmod>'));
assert.equal(SITEMAP_CHILDREN.length, 6);
const childXml = Object.fromEntries(SITEMAP_CHILDREN.map(path => [path, '<urlset><url><lastmod>2026-12-11</lastmod></url></urlset>']));
const index = renderSitemapIndex(SITEMAP_CHILDREN, path => childXml[path]);
assert.ok(index.includes('<sitemapindex'));
assert.equal((index.match(/<sitemap>/g) || []).length, 6);
assert.ok(index.includes(site + '/sitemap-products.xml'));
console.log('OK: split sitemaps contain only existing, indexable self-canonical URLs and the index lists all six child sitemaps.');
