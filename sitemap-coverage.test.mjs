import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const SITE = 'https://stermontarcade.co.ke';
const NS = 'http://www.sitemaps.org/schemas/sitemap/0.9';

function readSitemap(file, expected) {
  assert.ok(existsSync(file), file + ' must be generated');
  const xml = readFileSync(file, 'utf8');
  assert.match(xml, new RegExp('<urlset xmlns="' + NS.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '">'));
  const blocks = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)];
  assert.equal(blocks.length, (xml.match(/<url>/g) || []).length, file + ' must contain complete URL entries');
  const urls = blocks.map(([, block]) => {
    const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1];
    const lastmod = block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1];
    assert.ok(loc, file + ' entry is missing <loc>');
    assert.ok(lastmod && Number.isFinite(Date.parse(lastmod)), file + ' entry has invalid <lastmod>: ' + lastmod);
    assert.ok(loc.startsWith(SITE + '/'), file + ' contains a non-canonical host URL: ' + loc);
    assert.ok(expected.test(loc), file + ' contains a URL of the wrong type: ' + loc);
    return loc;
  });
  assert.equal(new Set(urls).size, urls.length, file + ' must not contain duplicate URLs');
  return urls;
}

function jsonLd(html, page) {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.ok(blocks.length, page + ' must contain JSON-LD');
  return blocks.map(([, raw]) => JSON.parse(raw));
}

const productUrls = readSitemap('sitemap-products.xml', /^https:\/\/stermontarcade\.co\.ke\/p\/[a-z0-9-]+\.html$/);
const categoryUrls = readSitemap('sitemap-categories.xml', /^https:\/\/stermontarcade\.co\.ke\/c\/(?:[a-z0-9-]+\.html)?$/);
const rootUrls = readSitemap('sitemap.xml', /^https:\/\/stermontarcade\.co\.ke\//);
const robots = readFileSync('robots.txt', 'utf8');
assert.match(robots, /^Sitemap: https:\/\/stermontarcade\.co\.ke\/sitemap-categories\.xml$/m, 'robots.txt must advertise the generated category sitemap');
assert.ok(productUrls.length > 0, 'product sitemap must not be empty');
assert.ok(categoryUrls.length > 0, 'category sitemap must not be empty');
for (const url of [...productUrls, ...categoryUrls]) assert.ok(rootUrls.includes(url), 'root sitemap must include ' + url);

// Every generated, indexable product page must appear in the product sitemap and remain self-canonical.
const productFiles = readdirSync('p').filter(file => file.endsWith('.html'));
const indexableProductFiles = productFiles.filter(file => {
  const html = readFileSync('p/' + file, 'utf8');
  return html.includes('<meta name="stm-id"') && /<meta name="robots" content="index/i.test(html);
});
assert.equal(productUrls.length, indexableProductFiles.length, 'product sitemap must cover every active indexable product page');
for (const file of indexableProductFiles) {
  const html = readFileSync('p/' + file, 'utf8');
  const url = SITE + '/p/' + file;
  assert.match(html, new RegExp('<link rel="canonical" href="' + url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '">'));
  const data = jsonLd(html, url);
  const product = data.find(item => ['Product', 'ProductGroup'].includes(item['@type']));
  assert.ok(product, url + ' must have Product or ProductGroup structured data');
  const offers = product['@type'] === 'ProductGroup' ? (product.hasVariant || []).map(v => v.offers) : [product.offers];
  assert.ok(offers.some(offer => offer && offer.priceCurrency === 'KES' && Number(offer.price) > 0 && offer.shippingDetails), url + ' must expose a KES Offer with shipping details');
  assert.ok(data.some(item => item['@type'] === 'BreadcrumbList'), url + ' must expose BreadcrumbList');
  assert.ok(data.some(item => Array.isArray(item['@type']) && item['@type'].includes('Store')), url + ' must expose Store trust data');
}

// Every indexable generated category page must appear in the category sitemap and have a breadcrumb.
const categoryFiles = readdirSync('c').filter(file => file.endsWith('.html'));
const indexableCategoryFiles = categoryFiles.filter(file => {
  const html = readFileSync('c/' + file, 'utf8');
  return /<meta name="robots" content="index/i.test(html) && /<link rel="canonical"/i.test(html);
});
assert.equal(categoryUrls.length, indexableCategoryFiles.length, 'category sitemap must cover every indexable generated category page');
for (const file of indexableCategoryFiles) {
  const html = readFileSync('c/' + file, 'utf8');
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/i)?.[1];
  assert.ok(canonical, 'category page must have a canonical: ' + file);
  assert.ok(categoryUrls.includes(canonical), 'category canonical must be in category sitemap: ' + file);
  const data = jsonLd(html, canonical);
  assert.ok(data.some(item => item['@type'] === 'BreadcrumbList'), canonical + ' must expose BreadcrumbList');
}

console.log('Sitemap coverage: ' + productUrls.length + ' product URLs, ' + categoryUrls.length + ' category URLs; all canonical pages and JSON-LD validated.');
