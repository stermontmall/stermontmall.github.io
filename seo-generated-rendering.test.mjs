// CI guard for the visible body of generated p/*.html product pages.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
const files = readdirSync('p').filter(f => f.endsWith('.html'));
assert.ok(files.length > 0, 'generated p/*.html pages must exist');
let checked = 0;
for (const file of files) {
  const html = readFileSync('p/' + file, 'utf8');
  if (!html.includes('<meta name="stm-id"')) continue; // ignore historical redirect stubs
  const body = (html.match(/<div class="[^"]*\bbox\b[^"]*\bproduct-description\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i) || [])[1] || '';
  assert.ok(body, file + ': visible product-description body must exist');
  assert.ok(!/&lt;\/?(?:h2|h3|h4|p|strong)\b/i.test(body), file + ': escaped HTML tag leaked into visible description');
  assert.ok(!/\[[^\]]+\]\((?:https?:\/\/|\/)[^)]+\)/.test(body), file + ': unrendered Markdown link leaked into visible description');
  checked++;
}
console.log('seo-generated-rendering: ' + checked + ' generated product pages passed escaped-HTML and Markdown-link checks.');


// Pack selector regression: Termitop 450 EC must expose all three active pack sizes in ascending order.
const termitopPage = readFileSync('p/termitop-450ec-100ml.html', 'utf8');
assert.ok(termitopPage.includes('data-pack-selector'), 'Termitop must render a pack selector');
const packLabels = [...termitopPage.matchAll(/class="pack-option-title"[^>]*>([^<]+)/g)].map(m => m[1]);
assert.deepEqual(packLabels, ['100ml', '500ml', '1L'], 'Termitop pack options must be labelled and ordered by size');
const packPrices = [...termitopPage.matchAll(/class="pack-option-price"[^>]*>([^<]+)/g)].map(m => m[1]);
assert.equal(packPrices.length, packLabels.length, 'every Termitop pack option must show a price');
for (const p of packPrices) assert.match(p, /^KSh [\\d,]+$/, 'pack price must be formatted as KSh amount, got: ' + p);
assert.match(termitopPage, /max-width:359px/);
assert.match(termitopPage, /min-width:768px/);
assert.match(termitopPage, /class="pack-option-title"/);
assert.match(termitopPage, /\\.pack-option>\\*/);
assert.doesNotMatch(termitopPage, /pack-selected-badge/, 'selected state must not inject a floating badge into the pack card');
assert.match(termitopPage, /text-decoration:none!important;text-decoration-line:none!important/, 'pack labels must explicitly disable inherited strikethrough');
// Single-listing multi-pack families must use parent-level SEO copy and describe all selectable sizes.
const shenkePage = readFileSync('p/shenke-electric-mosquito-mats.html', 'utf8');
assert.ok(shenkePage.includes('data-pack-selector'), 'Shenke mats must render one shared pack selector');
assert.deepEqual([...shenkePage.matchAll(/class="pack-option-title"[^>]*>([^<]+)</g)].map(m => m[1]), ['30 mats', '60 mats', '90 mats', '120 mats']);
assert.match(shenkePage, /Available pack sizes: 30 mats, 60 mats, 90 mats, 120 mats\./);
const shenkeVisibleCopy = shenkePage.replace(/<script[\s\S]*?<\/script>/gi, '');
assert.doesNotMatch(shenkeVisibleCopy, /Pack contains 30 mats\.|30 mats only; no heater is included\./);
const shenkeTitle = shenkePage.match(/<title>([^<]+)<\/title>/i)?.[1] || '';
assert.doesNotMatch(shenkeTitle, /30 Pieces|60 Pieces|90 Pieces|120 Pieces/i, 'shared Shenke page title must not describe only one pack size');
assert.match(boltPage, /min-width:768px/);
assert.match(boltPage, /class="pack-option-title"/);
assert.match(boltPage, /\.pack-option>\*/);
assert.doesNotMatch(boltPage, /pack-selected-badge/, 'selected state must not inject a floating badge into the pack card');
console.log('seo-generated-rendering: verified Bolt pack labels, price cards and isolated responsive selector.');


// DIY-versus-professional cross-sell must exist for every requested pest category.
const { buildPestServiceCrosslink } = await import('./pest-service-crosslinks.mjs');
for (const slug of ['pest-control-fumigation', 'bed-bug-killers', 'cockroach-ant-killers', 'rodent-control', 'termite-control', 'mosquito-fly-control', 'fumigation-chemicals']) {
  const section = buildPestServiceCrosslink(slug);
  assert.match(section, /DIY pest control or professional fumigation\?/i, slug + ': comparison heading missing');
  assert.match(section, /Browse DIY products in this category/i, slug + ': DIY product route missing');
  assert.ok(section.includes('href="/c/' + slug + '.html"'), slug + ': canonical DIY category link missing');
  assert.match(section, /professional inspection/i, slug + ': professional guidance missing');
  assert.match(section, /href="\/services\//i, slug + ': service or guidance link missing');
}
console.log('seo-generated-rendering: verified DIY vs professional guidance for all seven pest categories.');
