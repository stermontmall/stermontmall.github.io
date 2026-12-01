// Version 8: deterministic, static crawl graph for every generated active product page.
// Human-facing navigation remains on the mobile-shell ?product= route; this file only adds SEO crawl anchors.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const DIR = 'p';
const START = '<!--stm-static-graph:start-->';
const END = '<!--stm-static-graph:end-->';
const esc = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const attr = (html, name) => (html.match(new RegExp('<meta name="' + name + '" content="([^"]*)"', 'i')) || [])[1] || '';
const title = html => ((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || '').replace(/<[^>]+>/g, '').trim();
const parentMap = existsSync('category-parent-map.json') ? JSON.parse(readFileSync('category-parent-map.json', 'utf8')) : {};
if (!existsSync(DIR)) throw new Error('Generated p/ directory is missing; run after generate-products.mjs.');

const pages = readdirSync(DIR).filter(f => f.endsWith('.html')).sort().flatMap(file => {
  const html = readFileSync(DIR + '/' + file, 'utf8');
  if (!html.includes('<meta name="stm-id"') || !/<meta name="robots" content="index/i.test(html)) return [];
  const crumb = (html.match(/<nav class="bc">([\s\S]*?)<\/nav>/i) || [])[1] || '';
  const categories = [...crumb.matchAll(/href="\/c\/([^"/]+)\.html"/g)].map(m => m[1]);
  const category = categories[categories.length - 1] || '';
  const parentCategory = category ? (parentMap[category] || category) : '';
  return [{ file, href: 'https://stermontarcade.co.ke/p/' + file, name: title(html) || file, html, category, parentCategory,
    variantGroup: attr(html, 'stm-variant-group'), variantLabel: attr(html, 'stm-variant-label') }];
});
if (pages.length < 4) throw new Error('Static crawl graph needs at least four indexable product pages; found ' + pages.length);
const groups = new Map();
const categoryGroups = new Map();
for (const p of pages) {
  if (p.variantGroup) {
    if (!groups.has(p.variantGroup)) groups.set(p.variantGroup, []);
    groups.get(p.variantGroup).push(p);
  }
  if (p.parentCategory) {
    if (!categoryGroups.has(p.parentCategory)) categoryGroups.set(p.parentCategory, []);
    categoryGroups.get(p.parentCategory).push(p);
  }
}
// Pages whose category family has fewer than four products cannot form a ring of their own. They share one ring
// (the "small families" pool) so each of them is also linked FROM three other pages. Linking them to the next pages in the
// full catalogue guarantees nothing: those pages' own rings never point back, and a lone product (e.g. the only car) got one inbound link.
const smallFamilyPool = pages.filter(x => (categoryGroups.get(x.parentCategory) || []).length < 4);
let changed = 0;
for (const p of pages) {
  // Prefer products from the same category family; otherwise use the small-family ring; use the full active catalogue
  // only if even that ring has fewer than four pages, so every page can still receive three inbound links.
  const family = categoryGroups.get(p.parentCategory) || [];
  const relatedPool = family.length >= 4 ? family : (smallFamilyPool.length >= 4 ? smallFamilyPool : pages);
  const index = relatedPool.findIndex(x => x.file === p.file);
  const related = [1,2,3].map(n => relatedPool[(index + n) % relatedPool.length]);
  const siblings = (groups.get(p.variantGroup) || []).filter(x => x.file !== p.file);
  const block = START +
    '<section class="product-static-crawl-links" aria-label="Related product pages">' +
    '<h2>Related product pages</h2><ul>' +
    related.map(x => '<li><a data-crawl-link href="' + x.href + '">' + esc(x.name) + '</a></li>').join('') +
    '</ul>' +
    (siblings.length ? '<h2>Other pack sizes</h2><ul>' + siblings.map(x => '<li><a data-crawl-link href="' + x.href + '">' + esc(x.variantLabel || x.name) + '</a></li>').join('') + '</ul>' : '') +
    '</section>' + END;
  let html = p.html.replace(/<!--stm-static-graph:start-->[\s\S]*?<!--stm-static-graph:end-->/g, '');
  const at = html.indexOf('<div class="stk"');
  if (at < 0) throw new Error('Could not find product-page insertion point in ' + p.file);
  html = html.slice(0, at) + block + '\n' + html.slice(at);
  if (html !== p.html) { writeFileSync(DIR + '/' + p.file, html); changed++; }
}
console.log('Static product crawl graph refreshed: ' + pages.length + ' pages; three deterministic inbound related-product links per page; ' + changed + ' pages updated.');
