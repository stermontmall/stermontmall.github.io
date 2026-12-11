import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const files = [
  'seo-agro/build.mjs',
  'seo-pest/build.mjs',
  'seo-extras.mjs',
  'seo-blog-chrome.mjs',
  'seo-product-extras.mjs',
  'generate-products.mjs',
  'wa-float.js',
  'index.html',
  'SEO-PLAYBOOK.md',
  'storefront-neon.html',
  'services/bed-bug-fumigation-nairobi.html',
  'services/cockroach-fumigation-nairobi.html',
  'services/rodent-control-nairobi-kenya.html',
  'services/termite-control-services-kenya.html'
];
for (const path of files) {
  const source = read(path);
  assert.doesNotMatch(source, /(?:\+254\s*748\s*888\s*230|254748888230)/, path + ' must not publish the retired customer-care number');
}
const checkout = read('checkout.html');
assert.match(checkout, /0748888230/, 'M-Pesa Paybill account number must remain unchanged');
assert.match(checkout, /https:\/\/wa\.me\/254789514060/, 'checkout WhatsApp support must use the official customer-care number');
assert.match(read('seo-blog-chrome.mjs'), /254748888230/g, 'blog generator must repair legacy post and index phone references during build');

console.log('OK: retired customer-care number removed from maintained sources; M-Pesa Paybill 0748888230 preserved.');
