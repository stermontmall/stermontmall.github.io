import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderHomeGridFallback, normalizeHomepageCwvMarkup, rankHomepageProducts } from './home-grid-ssr.mjs';
const rows = [
  { name: 'Sprayer & <Nozzle>', price: 1250, stock: 9, href: 'https://stermontarcade.co.ke/?product=spray-1', image: 'https://images.example/spray.webp' },
  { name: 'Sold Out Item', price: 500, stock: 0, href: 'https://stermontarcade.co.ke/?product=sold-out' },
  { name: 'Unknown Stock Item', price: 500, stock: null, href: 'https://stermontarcade.co.ke/?product=unknown-stock' },
  { name: 'Unsafe Link', price: 500, stock: 3, href: 'https://evil.example/?product=unsafe' },
  { name: 'Second Item', price: 2000, stock: 1, href: 'https://stermontarcade.co.ke/?product=second' }
];
const html = renderHomeGridFallback(rows, { limit: 8 });
assert.equal((html.match(/ssr-product-card/g) || []).length, 2);
assert.ok(html.includes('href="https://stermontarcade.co.ke/p/spray-1.html"'));
assert.ok(html.includes('href="https://stermontarcade.co.ke/p/second.html"'));
assert.doesNotMatch(html, /href="[^"]*\?product=/);
assert.match(html, /Sprayer &amp; &lt;Nozzle&gt;/);
assert.match(html, /KSh 1,250/);
assert.match(html, /width="320" height="320" loading="lazy"/, 'homepage product images reserve intrinsic dimensions and remain lazy-loaded');
assert.doesNotMatch(html, /Sold Out Item|Unknown Stock Item|Unsafe Link/);
assert.equal(renderHomeGridFallback(rows, { limit: 0 }), '');
console.log('OK: homepage SSR eligibility, canonical static product URLs, escaping and KES prices');
const ranked = rankHomepageProducts([
  { name: 'Television', price: 12000, stock: 2, priority_score: 100, featured: true, categories: { slug: 'televisions' }, images: ['https://images.example/tv.webp'] },
  { name: 'SCUD 5 WP 100g', price: 650, stock: 10, priority_score: 20, featured: false, categories: { slug: 'pest-control-fumigation' }, images: ['https://images.example/scud.webp'] },
  { name: 'Fertilizer', price: 900, stock: 3, priority_score: 15, featured: false, categories: { slug: 'fertilizers' }, images: ['https://images.example/fertilizer.webp'] }
]);
assert.deepEqual(ranked.map(p => p.name), ['SCUD 5 WP 100g', 'Fertilizer', 'Television'], 'pest-control and agrovet products must precede general merchandise');
console.log('OK: topical pest-control and agrovet products rank ahead of general merchandise');


const initialHome = '<p id="grid-empty" class="text-center" hidden>No products match these filters.</p><img src="/assets/stermont-christmas-2027.svg" width="1600" height="720" fetchpriority="high"><div id="qb-sizes" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px"></div><div id="pp-sizes" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px"></div></head>';
const normalHome = normalizeHomepageCwvMarkup(initialHome);
assert.match(normalHome, /id="grid-empty"[^>]*hidden[^>]*aria-hidden="true"/);
assert.ok(normalHome.includes('src="https://stermontarcade.co.ke/assets/stermont-christmas-2027.svg"'));
assert.match(normalHome, /width="1600" height="720" fetchpriority="high"/);
assert.match(normalHome, /id="qb-sizes" class="pack-selector-grid"/);
assert.match(normalHome, /id="pp-sizes" class="pack-selector-grid"/);
assert.match(normalHome, /max-width:359px/);
assert.match(normalHome, /min-width:768px/);
assert.match(normalHome, /id="stm-pack-selector-responsive"/);
assert.equal(normalizeHomepageCwvMarkup(normalHome), normalHome, 'homepage CWV normalization is idempotent');
console.log('OK: initial empty state is hidden from assistive technology and hero uses canonical HTTPS host');

const mobileShell = readFileSync(new URL('./mobile-shell/app.js', import.meta.url), 'utf8');
assert.ok(mobileShell.includes('<img ${source} alt="${esc(productName)} product photo" width="320" height="320"'), 'mobile-shell product-card images must reserve intrinsic dimensions');
console.log('OK: hydrated mobile product cards reserve intrinsic image dimensions');
