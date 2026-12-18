import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const generator = readFileSync(new URL('./generate-products.mjs', import.meta.url), 'utf8');
const links = readFileSync(new URL('./product-links.js', import.meta.url), 'utf8');
const homepage = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const has = (source, fragment, message) => assert.ok(source.includes(fragment), message);

has(generator, "const SITE = 'https://stermontarcade.co.ke'", 'generator must use the custom canonical domain');
has(generator, '<link rel="canonical" href="${SITE}${path}">', 'generated pages must self-canonicalize to clean static URLs');
has(generator, '<meta property="og:url" content="${SITE}${path}">', 'Open Graph URL must match the canonical URL');
has(generator, "'@type': 'Product'", 'single-SKU pages must emit Product schema');
has(generator, "'@type': 'Offer'", 'product schema must include Offer data');
has(generator, "priceCurrency: 'KES'", 'offers must use KES');
has(generator, 'availability:', 'offers must report stock availability');
// product_code is the permanent catalogue SKU. A database UUID is not a valid customer-facing SKU fallback.
has(generator, "sku: String(p.product_code || '')", 'SKU must come from the catalogue product_code, never the database UUID');
has(generator, "sku: String(v.product_code || p.product_code || '')", 'variant SKU must come from its catalogue product_code or parent product_code');
has(generator, "brand: { '@type': 'Brand'", 'brand must use Schema.org Brand');
has(generator, 'productIdentifiers(p)', 'GTIN/MPN must come only from verified catalogue identifiers');
has(generator, "'@type': 'ProductGroup'", 'verified pack variants must emit ProductGroup');
has(generator, 'encodeURIComponent(pageSlugFor(v.id))', 'ProductGroup variant offers must point to canonical product pages');
has(generator, 'p.variants?.length > 1 && !SINGLE_LISTING_VARIANT_GROUPS.has(p.variant_group)', 'single-listing packs must not emit sibling crawl links to themselves');
has(generator, 'hasVariant: p.variants.map', 'ProductGroup must link its variants');
has(generator, "'@type': 'BreadcrumbList'", 'product pages must emit breadcrumb schema');
has(generator, 'shippingDetails: SHIPPING', 'offers must include Kenya delivery metadata');
has(generator, 'availableAtOrFrom: PICKUP_PLACE', 'offers must include Sarit Centre pickup metadata');
for (const key of ['min_price', 'max_price', 'cat', 'cart', 'tab', 'page']) has(generator, '"' + key + '"', 'product and category pages must noindex ' + key + ' query states');
has(generator, 'All 47 counties in Kenya', 'store and delivery schema must name the full service area');
has(generator, 'Sarit Centre, Westlands, Nairobi', 'store schema must identify the pickup location');

has(links, "https://stermontarcade.co.ke/p/", 'crawl links must use absolute canonical product URLs');
has(links, "https://stermontarcade.co.ke/?product=", 'shopper navigation may use the mobile-shell query route');
assert.ok(!generator.includes('github.io/p/'), 'GitHub Pages host must never be emitted as a product canonical');

const scripts = [...homepage.matchAll(/<script type="application\\/ld\\+json">([\\s\\S]*?)<\\/script>/g)].map(m => JSON.parse(m[1]));
const store = scripts.find(x => x['@type'] === 'OnlineStore');
const pickup = scripts.find(x => x['@type'] === 'LocalBusiness');
assert.ok(store, 'homepage must publish OnlineStore schema');
assert.ok(pickup, 'homepage must publish LocalBusiness schema');
assert.equal(store.telephone, '+254789514060');
assert.equal(pickup.telephone, '+254789514060');
assert.match(store.description, /all 47 counties/i);
assert.match(pickup.description, /Sarit Centre, Westlands, Nairobi, Kenya/i);
assert.match(pickup.description, /all 47 counties/i);
assert.ok(JSON.stringify(pickup.areaServed).includes('All 47 counties in Kenya'), 'LocalBusiness areaServed must cover all 47 counties');

console.log('OK: canonical product URLs, Open Graph, catalogue-backed Product/ProductGroup SKUs, Offer/BreadcrumbList and Kenyan business coverage are guarded.');
