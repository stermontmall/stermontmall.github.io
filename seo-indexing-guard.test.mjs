// Protect the existing Google indexing contract without changing any live URLs or directives.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './old-url-redirects.test.mjs'; // old product addresses must keep working after each rebuild
import './seo-document-order.test.mjs'; // product pages must start with a valid HTML5 doctype

const generator = readFileSync('generate-products.mjs', 'utf8');
const robots = readFileSync('robots.txt', 'utf8');
const workflow = readFileSync('.github/workflows/product-pages.yml', 'utf8');
const homepage = readFileSync('index.html', 'utf8');
const mobileShell = readFileSync('mobile-shell/app.js', 'utf8');
const sitemap = readFileSync('sitemap.xml', 'utf8');
const productSitemap = readFileSync('sitemap-products.xml', 'utf8');
const napFiles = ['index.html','nairobi.html','about.html','contact.html','checkout.html','services/index.html','services/cockroach-fumigation-nairobi.html','services/rodent-control-nairobi-kenya.html','services/property-manager-construction-pest-control-kenya.html'];

// Every generated product/category page must retain a self-referencing canonical
// and be indexable by default. Query refinements are handled separately.
assert.match(generator, /<link rel="canonical" href="\$\{SITE\}\$\{path\}">/);
// The generator uses a shared template: verify its indexable default and that the
// resulting robots meta tag is populated from that option (not a brittle literal).
assert.ok(generator.includes("robots = 'index, follow, max-image-preview:large'"), 'generated pages must default to index, follow and large image previews');
assert.ok(generator.includes('<meta name="robots" content="${esc(robots)}">'), 'generated pages must render the configured robots directive');
assert.match(generator, /\["search","sort","filter"\]/);
assert.match(generator, /noindex,follow/);

assert.ok(generator.includes('function sanitizeDescription(source)'), 'product descriptions must be sanitized before rendering');
assert.ok(generator.includes('LEAKED_DESCRIPTION_RE'), 'supplier and markup leakage patterns must be blocked');
assert.doesNotMatch(generator, /'@type': 'AggregateRating'/, 'name-matched aggregate ratings must not be emitted');
assert.doesNotMatch(generator, /'@type': 'Review'/, 'unverified SKU reviews must not be emitted as structured data');
assert.ok(generator.includes("'@type': 'CollectionPage'"), 'category pages must identify their collection');
assert.ok(generator.includes("'@type': 'ItemList'"), 'category pages must expose their product list');
assert.ok(generator.includes("'@type': 'BreadcrumbList'"), 'category pages must expose breadcrumb structured data');
assert.ok(generator.includes("seller: { '@type': 'Organization'") && generator.includes('name: BRAND }'), 'product offers must identify Stermont Arcade as seller');
assert.ok(generator.includes("shippingDestination: { '@type': 'DefinedRegion'") && generator.includes("addressCountry: 'KE'"), 'product offers must specify Kenya as the shipping destination');
assert.ok(generator.includes("availability: 'https://schema.org/'"), 'product offers must declare availability');
assert.doesNotMatch(sitemap, /seo-agro\/|seo-pest\/|\?product=/i, 'root sitemap must exclude batch directories and product query routes');
assert.doesNotMatch(productSitemap, /seo-agro\/|seo-pest\/|\?product=/i, 'product sitemap must contain only canonical product pages');

const sourceNap = {
  'seo-product-extras.mjs': '254789514060',
  'seo-extras.mjs': '+254 789 514 060',
  'seo-pest/build.mjs': '+254 789 514 060',
  'services/build-services.mjs': '+254789514060'
};
for (const [file, contact] of Object.entries(sourceNap)) {
  const source = readFileSync(file, 'utf8');
  assert.ok(source.includes(contact), file + ': source generator must use the official contact number');
  assert.doesNotMatch(source, /254748888230|\+254 748 888 230/, file + ': source generator must not use the retired contact number');
}
for (const file of napFiles) {
  const html = readFileSync(file, 'utf8');
  assert.doesNotMatch(html, /254748888230|\+254 748 888 230/, file + ': retired contact number must not remain in active page templates');
  assert.ok(html.includes('254789514060') || html.includes('+254 789 514 060'), file + ': official phone/WhatsApp number must be present');
  if (file !== 'checkout.html') {
    assert.ok(html.includes('The Sarit Centre, Karuna Road'), file + ': official Sarit Centre street address must be present');
    assert.ok(html.includes('Westlands, Nairobi'), file + ': official Westlands, Nairobi locality must be present');
  }
}

assert.ok(homepage.includes("q.get('product')") && homepage.includes('noindex, follow'), 'homepage boot must detect and noindex product query URLs');
assert.ok(homepage.includes("/p/'+encodeURIComponent(slug)+'.html"), 'homepage product query URLs must canonicalize to /p/');
assert.ok(mobileShell.includes("robotsMeta.content = queryProduct ? 'noindex, follow'"), 'mobile shell must keep product query URLs noindex');
assert.ok(mobileShell.includes("queryProduct ? '/p/' + encodeURIComponent(requestedProduct) + '.html'"), 'mobile shell must canonicalize product query URLs');
assert.ok(mobileShell.includes("new URL(canonicalPath || '/', 'https://stermontarcade.co.ke').href"), 'mobile-shell canonicals must use the production origin');


// Keep parameter URLs crawlable so Google can see the noindex directive.
// Keep the published sitemap endpoints discoverable.
assert.match(robots, /^User-agent: \*/m);
assert.match(robots, /^Allow: \/$/m);
assert.doesNotMatch(robots, /^Disallow: \/(p|c|blog|guides)\//m);
assert.match(robots, /^Sitemap: https:\/\/stermontarcade\.co\.ke\/sitemap\.xml$/m);
assert.match(robots, /^Sitemap: https:\/\/stermontarcade\.co\.ke\/sitemap-products\.xml$/m);
// The build must rebuild the root sitemap from current active catalogue page outputs,
// preserving editorial URLs while replacing stale product/category URLs.
assert.match(generator, /previousSitemap\.matchAll\(\/<url>/);
assert.match(generator, /sitemapUrls\.map\(u =>/);
assert.match(generator, /writeFileSync\('sitemap\.xml'/);
assert.match(generator, /writeFileSync\('robots\.txt'/);
assert.ok(generator.includes("startsWith(SITE + '/p/')"));
assert.ok(generator.includes("startsWith(SITE + '/c/')"));
// Category cards reserve the same square dimensions their CSS renders, preventing image-load layout shifts.
assert.ok(generator.includes('width="320" height="320" loading="lazy" decoding="async"'));
assert.ok(generator.includes('ul.g img{display:block;width:100%;height:auto;aspect-ratio:1/1;'));
// Product hero/card images reserve a square box to reduce layout shift.
assert.match(generator, /aspect-ratio:1\/1/);
// Image optimisation now goes through the ImageKit Web Proxy (imagekit-url.js); the
// original source URLs stay in the catalogue data. Supabase Storage transforms were
// removed in the Neon migration, so the old SUPABASE_IMAGE_TRANSFORMS probe is no longer checked.
assert.match(generator, /createRequire\(import\.meta\.url\)\('\.\/imagekit-url\.js'\)/);
assert.match(generator, /optimizedImageUrl = \(source, width\) => imageKitUrl\(source, width\)/);
assert.match(generator, /optimizedImageUrl\(u, 320\)/);
assert.match(generator, /optimizedImageUrl\(u, 900\)/);

// Sitemaps must not list noindex or canonicalised-elsewhere pages.
await import('./sitemap-indexable.test.mjs');
assert.match(generator, /isIndexablePage\(/);

// Ensure this protection test remains part of the production page-build gate.
assert.match(workflow, /node seo-indexing-guard\.test\.mjs/);

// Variant pack URLs must be full, self-canonical product pages with their own offer URLs.
assert.ok(generator.includes('const pageProducts = products;'), 'only real products and pack sizes get full pages');
assert.ok(!generator.includes('legacyPageProducts'), 'old addresses must not be duplicate full pages');
assert.ok(generator.includes('const packLabelOf = p =>'), 'missing variant labels should be recovered only from explicit pack quantities in product names');
assert.ok(generator.includes('p.variants?.find(v => v.id === p.id)'));
assert.ok(generator.includes("encodeURIComponent(sl(v.id)) + '.html'"));
// Historical slugs are loaded from Neon; do not silently query the retired Supabase table.
assert.ok(generator.includes('async function getHistoricalSlugs()'));
assert.ok(generator.includes('product_slug_redirects?select=old_slug,product_id'));
assert.ok(!generator.includes('SB}/rest/v1/product_slug_redirects'));
assert.ok(generator.includes('Old product addresses forward to the current page'), 'old addresses must forward to the current page');
assert.ok(generator.includes('<title>Redirecting'), 'old addresses must be redirect stubs, never duplicate pages');

console.log('SEO indexing guard: canonical, robots, variants, historical product URLs and sitemap checks passed.');
