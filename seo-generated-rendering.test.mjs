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
  assert.ok(!leaked.test(html), file + ': internal supplier, source-price or markup language must not appear anywhere in generated HTML');
  const body = (html.match(/<div class="[^"]*\bbox\b[^"]*\bproduct-description\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i) || [])[1] || '';
  assert.ok(body, file + ': visible product-description body must exist');
  assert.ok(!/&lt;\/?(?:h2|h3|h4|p|strong)\b/i.test(body), file + ': escaped HTML tag leaked into visible description');
  assert.ok(!/\[[^\]]+\]\((?:https?:\/\/|\/)[^)]+\)/.test(body), file + ': unrendered Markdown link leaked into visible description');
  assert.ok(!leaked.test(body), file + ': supplier or internal markup language leaked into visible description');
  const metaDesc = (html.match(/<meta name="description" content="([^"]*)"/i) || [])[1] || '';
  assert.ok(!leaked.test(metaDesc), file + ': supplier or internal markup language leaked into meta description');
  assert.ok(!/\balt=["'](?:undefined|undefined product photo)["']/i.test(html), file + ': undefined image alt leaked');

  for (const image of html.matchAll(/<img\b[^>]*>/gi)) {
    assert.match(image[0], /\balt=["'][^"']+["']/i, file + ': every product image must have non-empty alt text');
    assert.doesNotMatch(image[0], /\balt=["']\s*["']/i, file + ': empty image alt text is not allowed for product images');
  }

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
const categoryFiles = readdirSync('c').filter(f => f.endsWith('.html') && f !== 'index.html');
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
  const gridImages = [...html.matchAll(/<img\b[^>]*\bwidth=["']320["'][^>]*>/gi)].map(match => match[0]);
  assert.ok(gridImages.length > 0, file + ': category grid must render dimensioned product thumbnails');
  for (const image of gridImages) {
    assert.match(image, /\bheight=["']320["']/i, file + ': product grid thumbnails must declare 320px height');
    assert.match(image, /\bloading=["']lazy["']/i, file + ': product grid thumbnails must lazy-load');
    assert.match(image, /\bdecoding=["']async["']/i, file + ': product grid thumbnails must decode asynchronously');
  }
  for (const item of (itemList.itemListElement || [])) {
    if (item.url) assert.match(item.url, /^https:\/\/stermontarcade\.co\.ke\/p\/[^/]+\.html$/, file + ': ItemList product URL must be canonical');
  }
  categoriesChecked++;
}
const propertyServicePath = 'services/property-manager-construction-pest-control-kenya.html';
const propertyService = readFileSync(propertyServicePath, 'utf8');
assert.match(propertyService, /<link rel="canonical" href="https:\/\/stermontarcade\.co\.ke\/services\/property-manager-construction-pest-control-kenya\.html">/);
assert.ok(propertyService.includes('Request a quotation'), 'commercial service without verified price must ask for a quotation');
assert.ok(!/KSh NaN|NaN to NaN/.test(propertyService), 'quote-only service must not render invalid price values');
assert.ok(propertyService.includes('WhatsApp') && propertyService.includes('254789514060'), 'commercial service must use the official WhatsApp contact');
assert.ok(propertyService.includes('streetAddress":"The Sarit Centre, Karuna Road"') && propertyService.includes('addressLocality":"Westlands, Nairobi"'), 'commercial service must use the official Sarit Centre address');
assert.ok(!propertyService.includes('254748888230'), 'commercial service must not expose the retired phone number');
const serviceScripts = [...propertyService.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
const serviceNodes = [];
const collectService = value => {
  if (Array.isArray(value)) return value.forEach(collectService);
  if (!value || typeof value !== 'object') return;
  serviceNodes.push(value);
  Object.values(value).forEach(collectService);
};
for (const match of serviceScripts) collectService(JSON.parse(match[1]));
const serviceNode = serviceNodes.find(node => node['@type'] === 'Service' && node.name === 'Property Manager & Construction Pest Control');
assert.ok(serviceNode, 'property management service schema must exist');
assert.ok(!serviceNode.offers, 'quote-only service must not publish an invented price offer');
for (const slug of ['pest-control-fumigation','termite-control','bed-bug-killers','cockroach-ant-killers','rodent-control','pest-monitoring-inspection-tools']) {
  assert.ok(propertyService.includes('/c/' + slug + '.html'), 'property service must link to relevant product category ' + slug);
}
const serviceIndex = readFileSync('services/index.html', 'utf8');
assert.ok(serviceIndex.includes('/services/property-manager-construction-pest-control-kenya.html'), 'services index must link to the new commercial vertical');
const nairobiPage = readFileSync('nairobi.html', 'utf8');
for (const slug of ['hotel-pest-control-fumigation-kenya','restaurant-commercial-kitchen-pest-control-kenya','school-pest-control-fumigation-kenya','warehouse-factory-pest-control-fumigation-kenya','property-manager-construction-pest-control-kenya']) {
  assert.ok(nairobiPage.includes('/services/' + slug + '.html'), 'Nairobi page must link to commercial service ' + slug);
}
const commercialCategoryLinks = {
  'hotel-pest-control-fumigation-kenya': ['pest-control-fumigation','bed-bug-killers','cockroach-ant-killers','mosquito-fly-control','rodent-control','pest-monitoring-inspection-tools'],
  'restaurant-commercial-kitchen-pest-control-kenya': ['pest-control-fumigation','cockroach-ant-killers','rodent-control','mosquito-fly-control','pest-monitoring-inspection-tools'],
  'school-pest-control-fumigation-kenya': ['pest-control-fumigation','bed-bug-killers','cockroach-ant-killers','rodent-control','mosquito-fly-control'],
  'warehouse-factory-pest-control-fumigation-kenya': ['pest-control-fumigation','rodent-control','termite-control','pest-monitoring-inspection-tools','sprayers-equipment'],
  'property-manager-construction-pest-control-kenya': ['pest-control-fumigation','termite-control','bed-bug-killers','cockroach-ant-killers','rodent-control','pest-monitoring-inspection-tools']
};
for (const [slug, categories] of Object.entries(commercialCategoryLinks)) {
  const html = readFileSync('services/' + slug + '.html', 'utf8');
  assert.ok(html.includes('254789514060'), slug + ' must use the official WhatsApp number');
  assert.ok(html.includes('Request a bulk/commercial quote on WhatsApp'), slug + ' must have a commercial WhatsApp quote action');
  for (const category of categories) assert.ok(html.includes('/c/' + category + '.html'), slug + ' must link to category ' + category);
}
console.log('seo-generated-rendering: ' + checked + ' product pages and ' + categoriesChecked + ' category pages passed description, canonical, image and JSON-LD checks.');
await import('./seo-indexing-guard.test.mjs');
