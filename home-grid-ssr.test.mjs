import assert from 'node:assert/strict';
import { renderHomeGridFallback } from './home-grid-ssr.mjs';
const rows = [
  { name: 'Buy Bedlam 200SL Insecticide 100ml', price: 700, old_price: 900, stock: 9, href: 'https://stermontarcade.co.ke/p/bedlam-100.html', image: 'https://images.example/bedlam.webp' },
  { name: 'Sold Out Item', price: 500, stock: 0, href: 'https://stermontarcade.co.ke/?product=sold-out' },
  { name: 'Unknown Stock Item', price: 500, stock: null, href: 'https://stermontarcade.co.ke/?product=unknown-stock' },
  { name: 'Unsafe Link', price: 500, stock: 3, href: 'https://evil.example/?product=unsafe' },
  { name: 'Second Item', price: 2000, stock: 1, href: 'https://stermontarcade.co.ke/?product=second' }
];
const html = renderHomeGridFallback(rows, { limit: 8, eagerFirst: true });
assert.equal((html.match(/ssr-product-card/g) || []).length, 2);
assert.ok(html.includes('href="https://stermontarcade.co.ke/p/bedlam-100.html"'));
assert.ok(html.includes('href="https://stermontarcade.co.ke/p/second.html"'));
assert.doesNotMatch(html, /href="[^"]*\?product=/);
assert.match(html, /Bedlam 200SL Insecticide 100ml/);
assert.doesNotMatch(html, /Buy Bedlam/);
assert.match(html, /KSh 700/);
assert.match(html, /22% OFF/);
assert.match(html, /fetchpriority="high"/);
assert.match(html, /loading="eager"/);
assert.doesNotMatch(html, /Sold Out Item|Unknown Stock Item|Unsafe Link/);
assert.equal(renderHomeGridFallback(rows, { limit: 0 }), '');
console.log('OK: homepage SSR eligibility, canonical links, cleaned titles, prices and discount badges');
