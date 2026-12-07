// Generated-page regression: every active/indexable product is reachable from products.html,
// its category hub and at least three other static product pages.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
const root = 'https://stermontarcade.co.ke';
const productsHtml = readFileSync('products.html', 'utf8');
const parent = existsSync('category-parent-map.json') ? JSON.parse(readFileSync('category-parent-map.json', 'utf8')) : {};
// generate-products.mjs moves these two category hubs out of c/ (the old c/ URL becomes a redirect stub), so the real hub page lives at the root.
const RELOCATED_HUBS = { 'stermont-cars-for-sale': 'cars-for-sale.html', 'mens-fashion': 'fashion.html' };
const hubPath = cat => RELOCATED_HUBS[cat] || 'c/' + cat + '.html';
const files = readdirSync('p').filter(f => f.endsWith('.html'));
const pages = files.flatMap(file => {
  const html = readFileSync('p/' + file, 'utf8');
  if (!html.includes('<meta name="stm-id"') || !/<meta name="robots" content="index/i.test(html)) return [];
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/i);
  assert.equal(canonical && canonical[1], root + '/p/' + file, file + ' must self-canonicalize to its exact product URL');
  for (const anchor of html.matchAll(/<a\\b([^>]*\\bdata-crawl-link\\b[^>]*)>/gi)) {
    const href = (anchor[1].match(/\\bhref=["']([^"']+)["']/i) || [])[1] || '';
    assert.match(href, /^https:\\/\\/stermontarcade\\.co\\.ke\\/p\\/[^/]+\\.html$/, file + ' crawl links must use absolute canonical /p/ URLs');
  }
  const crumb = (html.match(/<nav class="bc">([\s\S]*?)<\/nav>/i) || [])[1] || '';
  const cats = [...crumb.matchAll(/href="\/c\/([^"/]+)\.html"/g)].map(m => m[1]);
  const category = cats[cats.length - 1] || '';
  const variantGroup = (html.match(/<meta name="stm-variant-group" content="([^"]*)"/i) || [])[1] || '';
  return [{ file, href: root + '/p/' + file, html, category, parentCategory: category ? (parent[category] || category) : '', variantGroup }];
});
assert.ok(pages.length >= 4, 'at least four indexable product pages must exist');
for (const p of pages) {
  assert.ok(productsHtml.includes(p.href), p.file + ' must have an absolute canonical static link from products.html');
  let cat = p.category, catHtml = '';
  for (let i = 0; cat && i < 5; i++, cat = parent[cat]) {
    const path = hubPath(cat);
    if (existsSync(path)) {
      const candidate = readFileSync(path, 'utf8');
      if (candidate.includes('</main>')) { catHtml = candidate; break; }
    }
  }
  assert.ok(catHtml.includes(p.href), p.file + ' must have an absolute canonical static link from its category hub');
  const incomingPages = pages.filter(source => source.file !== p.file && source.html.includes(p.href));
  assert.ok(incomingPages.length >= 3, p.file + ' must receive at least three static related-product links; got ' + incomingPages.length);
  const familySize = pages.filter(source => source.parentCategory === p.parentCategory).length;
  if (p.parentCategory && familySize >= 4) {
    const familyIncoming = incomingPages.filter(source => source.parentCategory === p.parentCategory).length;
    assert.ok(familyIncoming >= 3, p.file + ' must receive three related links from its category family; got ' + familyIncoming);
  }
  if (p.variantGroup) {
    const siblings = pages.filter(other => other.variantGroup === p.variantGroup && other.file !== p.file);
    for (const sibling of siblings) assert.ok(p.html.includes(sibling.href), p.file + ' must link to sibling pack size ' + sibling.file);
  }
}
console.log('seo-static-link-graph: ' + pages.length + ' product pages passed category, products index and 3+ inbound related-link checks.');
