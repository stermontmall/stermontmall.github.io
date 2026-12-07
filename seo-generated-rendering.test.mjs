// CI guard for the visible body of generated p/*.html product pages.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
const root = 'https://stermontarcade.co.ke';
const leaked = /\b(?:Agropests|AgriGuard)\b|\bsupplier[- ](?:listed|reference|retail)\b|\b(?:baseline cost|source price|retail estimate)\b|\b\d+(?:\.\d+)?\s*(?:%|percent)\s*(?:markup|margin)\b|\b(?:markup|margin)\s*(?:of|at|=)?\s*\d+(?:\.\d+)?\s*(?:%|percent)\b/i;
const files = readdirSync('p').filter(f => f.endsWith('.html'));
assert.ok(files.length > 0, 'generated p/*.html pages must exist');
let checked = 0;
for (const file of files) {
  const html = readFileSync('p/' + file, 'utf8');
  if (!html.includes('<meta name="stm-id"')) continue; // ignore historical redirect stubs
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/i);
  assert.equal(canonical && canonical[1], root + '/p/' + file, file + ': product canonical must be the exact /p/ URL');
  const body = (html.match(/<div class="[^"]*\bbox\b[^"]*\bproduct-description\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i) || [])[1] || '';
  assert.ok(body, file + ': visible product-description body must exist');
  assert.ok(!/&lt;\/?(?:h2|h3|h4|p|strong)\b/i.test(body), file + ': escaped HTML tag leaked into visible description');
  assert.ok(!/\[[^\]]+\]\((?:https?:\/\/|\/)[^)]+\)/.test(body), file + ': unrendered Markdown link leaked into visible description');
  assert.ok(!leaked.test(body), file + ': supplier or internal markup language leaked into visible description');
  const metaDesc = (html.match(/<meta name="description" content="([^"]*)"/i) || [])[1] || '';
  assert.ok(!leaked.test(metaDesc), file + ': supplier or internal markup language leaked into meta description');
  assert.ok(!/\balt=["'](?:undefined|undefined product photo)["']/i.test(html), file + ': undefined image alt leaked');
  const hero = (html.match(/<img\b[^>]*fetchpriority=["']high["'][^>]*>/i) || [])[0];
  if (hero) {
    assert.match(hero, /\bwidth=["']640["']/i, file + ': hero image must declare 640px width');
    assert.match(hero, /\bheight=["']640["']/i, file + ': hero image must declare 640px height');
  }
  const jsonScripts = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  assert.ok(jsonScripts.length > 0, file + ': JSON-LD scripts must exist');
  const nodes = [];
  const collect = value => {
    if (Array.isArray(value)) return value.forEach(collect);
    if (!value || typeof value !== 'object') return;
    nodes.push(value);
    Object.values(value).forEach(collect);
  };
  for (const match of jsonScripts) collect(JSON.parse(match[1]));
  const product = nodes.find(node => node['@type'] === 'Product' && node.offers && node.offers['@type'] === 'Offer');
  assert.ok(product, file + ': selected SKU must have Product + Offer structured data');
  assert.equal(product.offers.priceCurrency, 'KES', file + ': product offer currency must be KES');
  assert.equal(product.offers.seller && product.offers.seller.name, 'Stermont Arcade', file + ': offer seller must be Stermont Arcade');
  assert.ok(!nodes.some(node => ['AggregateRating', 'Review'].includes(node['@type'])), file + ': unverified rating/review structured data must not be emitted');
  checked++;
}
const categoryFiles = readdirSync('c').filter(f => f.endsWith('.html'));
let categoriesChecked = 0;
for (const file of categoryFiles) {
  const html = readFileSync('c/' + file, 'utf8');
  if (/http-equiv=["']refresh/i.test(html)) continue;
  const jsonScripts = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const nodes = [];
  const collect = value => {
    if (Array.isArray(value)) return value.forEach(collect);
    if (!value || typeof value !== 'object') return;
    nodes.push(value);
    Object.values(value).forEach(collect);
  };
  for (const match of jsonScripts) collect(JSON.parse(match[1]));
  assert.ok(nodes.some(node => node['@type'] === 'CollectionPage'), file + ': category CollectionPage schema missing');
  const itemList = nodes.find(node => node['@type'] === 'ItemList');
  assert.ok(itemList && Array.isArray(itemList.itemListElement), file + ': category ItemList schema missing');
  assert.ok(nodes.some(node => node['@type'] === 'BreadcrumbList'), file + ': category BreadcrumbList schema missing');
  for (const item of (itemList.itemListElement || [])) {
    if (item.url) assert.match(item.url, /^https:\/\/stermontarcade\.co\.ke\/p\/[^/]+\.html$/, file + ': ItemList product URL must be canonical');
  }
  categoriesChecked++;
}
console.log('seo-generated-rendering: ' + checked + ' product pages and ' + categoriesChecked + ' category pages passed description, canonical, image and JSON-LD checks.');
await import('./seo-indexing-guard.test.mjs');
