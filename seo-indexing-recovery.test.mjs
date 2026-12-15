import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const site = 'https://stermontarcade.co.ke';
const productSitemap = readFileSync('sitemap-products.xml', 'utf8');
const siteSitemap = readFileSync('sitemap.xml', 'utf8');

function page(path) {
  assert.ok(existsSync(path), 'generated page must exist: ' + path);
  return readFileSync(path, 'utf8');
}
function assertSelfCanonical(path, url, robots) {
  const html = page(path);
  assert.ok(html.includes('<link rel="canonical" href="' + url + '">'), path + ' must self-canonicalize');
  assert.ok(html.includes('<meta name="robots" content="' + robots + '">'), path + ' has the expected robots directive');
  return html;
}

// GSC's old 404 report for this product is now a live, indexable product page in the product sitemap.
assertSelfCanonical(
  'p/gmluminos-pro-glue-board-fly-catcher.html',
  site + '/p/gmluminos-pro-glue-board-fly-catcher.html',
  'index, follow, max-image-preview:large'
);
assert.ok(productSitemap.includes(site + '/p/gmluminos-pro-glue-board-fly-catcher.html'));

// These five URLs were previously inspected by Google as redirecting to category or sibling pages.
// They now resolve to their own active product pages and must remain directly linked in the sitemap.
const repairedRedirects = [
  'ridomil-gold-mz-68wg-fungicide-50g',
  'matco-72wp-fungicide-5kg',
  'shotgun-20-sp-insecticide-20g',
  'essie-mugo-cockroach-paste-200g',
  'boroking-250ml'
];
for (const slug of repairedRedirects) {
  const url = site + '/p/' + slug + '.html';
  assertSelfCanonical('p/' + slug + '.html', url, 'index, follow, max-image-preview:large');
  assert.ok(productSitemap.includes(url), slug + ' must be in the product sitemap');
}

// The two old root-level category routes are retained as reachable, noindex pages rather than missing URLs.
for (const slug of ['cars-for-sale', 'fashion']) {
  const path = slug + '.html';
  const url = site + '/' + path;
  assertSelfCanonical(path, url, 'noindex, follow');
  assert.ok(!siteSitemap.includes(url), slug + ' is noindex and must not enter the sitemap');
}

// Pack-size URLs consolidate into one ProductGroup page; variants are redirect stubs, not duplicate sitemap entries.
const shenke = assertSelfCanonical(
  'p/shenke-electric-mosquito-mats.html',
  site + '/p/shenke-electric-mosquito-mats.html',
  'index, follow, max-image-preview:large'
);
assert.ok(shenke.includes('"ProductGroup"'), 'Shenke parent page must expose ProductGroup structured data');
for (const size of ['30', '60', '90', '120']) {
  const slug = 'shenke-electric-mosquito-mats-' + size + '-pieces';
  const html = page('p/' + slug + '.html');
  assert.ok(html.includes('content="0;url=' + site + '/p/shenke-electric-mosquito-mats.html"'), slug + ' must point to the consolidated parent');
  assert.ok(!productSitemap.includes(site + '/p/' + slug + '.html'), slug + ' must not be a duplicate sitemap entry');
}

// A formerly noindex category is explicitly allowed to index because it now has substantive visible editorial content.
for (const slug of ['fish-farming', 'disinfectants-hygiene']) {
  const url = site + '/c/' + slug + '.html';
  const html = page('c/' + slug + '.html');
  assert.ok(html.includes('<link rel="canonical" href="' + url + '">'), slug + ' must self-canonicalize');
  assert.ok(html.includes('<meta name="robots" content="index, follow, max-image-preview:large">'), slug + ' must be indexable after the editorial exception');
  assert.ok(siteSitemap.includes(url), slug + ' must be present in the site sitemap');
}

console.log('Indexing recovery guards passed: 6 legacy URL fixes, 2 low-volume categories, Shenke ProductGroup.');
