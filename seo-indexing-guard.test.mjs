// Protect the existing Google indexing contract without changing any live URLs or directives.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSitemapRows, buildInspectionRows, buildAuditRow, writeSupabaseRows } from './seo-index-supabase.mjs';
import './old-url-redirects.test.mjs'; // old product addresses must keep working after each rebuild
import './seo-document-order.test.mjs'; // product pages must start with a valid HTML5 doctype
import './category-hubs.test.mjs'; // duplicate category children must not compete with their parent hub

const generator = readFileSync('generate-products.mjs', 'utf8');
const robots = readFileSync('robots.txt', 'utf8');
const workflow = readFileSync('.github/workflows/product-pages.yml', 'utf8');
const dailySeoWorkflow = readFileSync('.github/workflows/seo-daily.yml', 'utf8');
const extras = readFileSync('neon-extras.mjs', 'utf8');
const splitWorkflow = readFileSync('.github/workflows/seo-split-sitemaps.yml', 'utf8');
const splitGenerator = readFileSync('seo-split-sitemaps.mjs', 'utf8');

// Every generated product/category page must retain a self-referencing canonical
// and be indexable by default. Query refinements are handled separately.
assert.match(generator, /<link rel="canonical" href="\$\{SITE\}\$\{path\}">/);
// The generator uses a shared template: verify its indexable default and that the
// resulting robots meta tag is populated from that option (not a brittle literal).
assert.ok(generator.includes("robots = 'index, follow, max-image-preview:large'"), 'generated pages must default to index, follow and large image previews');
assert.ok(generator.includes('<meta name="robots" content="${esc(robots)}">'), 'generated pages must render the configured robots directive');
assert.ok(generator.includes('["search","q","sort","filter","min_price","max_price","cat","cart","tab","page"]'), "search, sort, filter, cart, tab and pagination query states must be noindex");
assert.match(generator, /noindex,follow/);

// Keep parameter URLs crawlable so Google can see the noindex directive.
// Keep the published sitemap endpoints discoverable.
assert.match(robots, /^User-agent: \*/m);
assert.match(robots, /^Allow: \/$/m);
assert.doesNotMatch(robots, /^Disallow: \/(p|c|blog|guides)\//m);
assert.match(robots, /^Sitemap: https:\/\/stermontarcade\.co\.ke\/sitemap\.xml$/m);
assert.match(robots, /^Sitemap: https:\/\/stermontarcade\.co\.ke\/sitemap-products\.xml$/m);
assert.match(robots, /^Sitemap: https:\/\/stermontarcade\.co\.ke\/sitemap-index\.xml$/m);
// The product build writes only the sitemap outputs staged by its protected workflow.
// A separate publisher runs after a successful build and owns the split category/static
// sitemaps plus sitemap index; keep that responsibility and its regression test explicit.
assert.ok(generator.includes("writeFileSync('sitemap-products.xml'"), 'catalogue build must emit the product sitemap');
assert.doesNotMatch(generator, /writeFileSync\('sitemap-(?:categories|static|index)\.xml'/, 'catalogue build must not leave unstaged split sitemap changes');
assert.ok(splitWorkflow.includes('workflows: ["Build product pages"]'), 'split sitemap publisher must run after product build');
assert.ok(splitWorkflow.includes("github.event.workflow_run.conclusion == 'success'"), 'split sitemap publisher must wait for a successful catalogue build');
assert.ok(splitWorkflow.includes('node seo-split-sitemaps.test.mjs') && splitWorkflow.includes('node seo-split-sitemaps.mjs'), 'split sitemap publisher must test and generate its outputs');
assert.ok(splitWorkflow.includes('git add -A'), 'split sitemap publisher must stage its complete generated output set');
assert.ok(splitGenerator.includes("'sitemap-categories.xml'") && splitGenerator.includes("'sitemap-static.xml'"), 'dedicated publisher must create category and static sitemaps');
assert.ok(splitGenerator.includes("'sitemap-index.xml'"), 'dedicated publisher must create the sitemap index');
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
assert.ok(generator.includes('NOINDEX_CATEGORY_SLUGS.has(slug)'), 'duplicate category child hubs must be excluded from indexing');
assert.ok(generator.includes("isIndexablePage(readFileSync(file, 'utf8'), SITE + path)"), 'homepage category links must be limited to indexable canonical hubs');

// Ensure this protection test remains part of the production page-build gate.
assert.match(workflow, /node seo-indexing-guard\.test\.mjs/);

// Variant offers must resolve to the canonical page for each pack group (shared parent for single-listing groups).
assert.ok(generator.includes('const pageProducts = products;'), 'only real products and pack sizes get full pages');
assert.ok(!generator.includes('legacyPageProducts'), 'old addresses must not be duplicate full pages');
assert.ok(generator.includes('const packLabelOf = p =>'), 'missing variant labels should be recovered only from explicit pack quantities in product names');
const variantSelection = readFileSync('product-variant-selection.mjs', 'utf8');
assert.ok(variantSelection.includes('v?.id === product.id') && variantSelection.includes('v?.slug === product.slug'), 'each pack-specific product page must select its own catalogue variant first');
assert.ok(variantSelection.includes('v?.is_default === true') && variantSelection.includes('sort(comparePackVariants)'), 'family fallback selection must remain explicit and deterministic');
assert.ok(generator.includes('await verifyImageKitImages(rows)'), 'product generation must enforce ImageKit host and HTTP status checks before writing pages');
const indexStatus = readFileSync('seo-index-status.mjs', 'utf8');
assert.ok(indexStatus.includes('Supabase is the primary inspection-history store'), 'Google indexing queue must use Supabase as the primary source');
assert.ok(indexStatus.includes('google_index_inspections?select=url,inspected_at'), 'Supabase indexing queue must read saved inspection history');
assert.ok(indexStatus.includes("table: 'google_product_sitemap_urls'"), 'Supabase must refresh the product sitemap priority snapshot');
assert.ok(indexStatus.includes("table: 'google_index_inspections'"), 'Supabase must persist inspected URL results');
assert.ok(indexStatus.includes("table: 'seo_audits'"), 'Supabase must persist Google indexing audit reports');

const sampleSitemapRows = buildSitemapRows([
  { url: 'https://stermontarcade.co.ke/p/sample-product.html', lastmod: '2026-12-18' },
  { url: 'https://stermontarcade.co.ke/c/sample-category.html', lastmod: '2026-12-18' }
], '2026-12-18T06:00:00.000Z');
assert.equal(sampleSitemapRows.length, 1, 'only product URLs belong in the Google product sitemap snapshot');
assert.equal(sampleSitemapRows[0].slug, 'sample-product', 'Supabase sitemap rows must store canonical product slugs');

const sampleInspectionRows = buildInspectionRows([
  { url: 'https://stermontarcade.co.ke/p/sample-product.html', verdict: 'PASS', state: 'Submitted and indexed', crawled: '2026-12-17' },
  { url: 'https://stermontarcade.co.ke/p/rate-limited.html', error: '429', rateLimited: true }
], '2026-12-18T06:00:00.000Z');
assert.equal(sampleInspectionRows.length, 1, 'rate-limited inspections must not overwrite a previous successful inspection');
assert.equal(sampleInspectionRows[0].last_crawl, '2026-12-17T00:00:00.000Z');

const sampleAudit = buildAuditRow({ inspectedAt: '2026-12-18T06:00:00.000Z', issueCount: 2, reportMarkdown: '# Index report', metrics: { checked: 75 } });
assert.equal(sampleAudit.source, 'google_url_inspection');
assert.equal(sampleAudit.issue_count, 2);

const supabaseWriteCalls = [];
await writeSupabaseRows({
  baseUrl: 'https://example.supabase.co/',
  serviceKey: 'test-key',
  table: 'google_index_inspections',
  rows: Array.from({ length: 205 }, (_, i) => ({ url: 'https://example.test/' + i })),
  conflictColumn: 'url',
  fetchImpl: async (url, init) => {
    supabaseWriteCalls.push({ url, init });
    return { ok: true, status: 201, text: async () => '' };
  }
});
assert.equal(supabaseWriteCalls.length, 3, 'Supabase indexing writes must be split into bounded batches');
assert.equal(JSON.parse(supabaseWriteCalls[0].init.body).length, 100);
assert.equal(JSON.parse(supabaseWriteCalls[2].init.body).length, 5);
assert.ok(generator.includes("encodeURIComponent(pageSlugFor(v.id)) + '.html'"));
// Both production and daily SEO builds must preload the historical URL map from the active Supabase catalogue.
assert.ok(generator.includes('async function getHistoricalSlugs()'));
assert.ok(generator.includes('process.env.SLUG_REDIRECTS_JSON'), 'the generator must consume the preloaded historical URL map');
assert.ok(extras.includes('product_slug_redirects?select=old_slug,product_id'), 'the shared extras step must fetch historical slugs from Supabase');
assert.ok(extras.includes('SUPABASE_SERVICE_ROLE_KEY'), 'the shared extras step must authenticate to Supabase');
assert.ok(workflow.includes('node neon-extras.mjs "$RUNNER_TEMP"'), 'production product-page builds must preload Supabase history');
assert.ok(dailySeoWorkflow.includes('node neon-extras.mjs "$RUNNER_TEMP"'), 'daily SEO builds must preload Supabase history');
assert.ok(!generator.includes('SB}/rest/v1/product_slug_redirects'));
assert.ok(generator.includes('Old product addresses forward to the current page'), 'old addresses must forward to the current page');
assert.ok(generator.includes('<title>Redirecting'), 'old addresses must be redirect stubs, never duplicate pages');

console.log('SEO indexing guard: canonical, robots, variants, historical product URLs and sitemap checks passed.');
