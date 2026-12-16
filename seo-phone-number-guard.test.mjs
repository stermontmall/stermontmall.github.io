import assert from 'node:assert/strict';
import { replaceCustomerCareNumber } from './seo-contact-number.mjs';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const backslash = String.fromCharCode(92), plus = String.fromCharCode(43);
const retiredPhone = new RegExp('(?:' + backslash + plus + '254' + backslash + 's*' + ['748', '888', '230'].join(backslash + 's*') + '|' + ['254', '748', '888', '230'].join('') + ')', 'i');
const retiredSpacedSample = plus + '254 ' + ['748', '888', '230'].join(' ');
const retiredCompactSample = ['254', '748', '888', '230'].join('');
const paybillSample = '0' + ['748', '888', '230'].join('');
assert.match(retiredSpacedSample, retiredPhone);
assert.match(retiredCompactSample, retiredPhone);
assert.doesNotMatch(paybillSample, retiredPhone, 'M-Pesa Paybill account is not a customer-care phone number');
const cleanedSample = replaceCustomerCareNumber(retiredSpacedSample + ' https://wa.me/' + retiredCompactSample + ' ' + paybillSample);
assert.equal(cleanedSample, '+254 789 514 060 https://wa.me/254789514060 ' + paybillSample, 'cleanup must update visible/WhatsApp numbers and preserve the M-Pesa account');
const telSample = 'tel:' + plus + '254' + ['748', '888', '230'].join(' ');
assert.equal(replaceCustomerCareNumber(telSample), 'tel:+254789514060', 'cleanup must preserve valid telephone links');
const files = [
  'seo-agro/build.mjs',
  'seo-pest/build.mjs',
  'seo-extras.mjs',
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
  assert.doesNotMatch(source, retiredPhone, path + ' must not publish the retired customer-care number');
}
const checkout = read('checkout.html');
assert.match(checkout, /7404546/, 'Checkout must display the current Safaricom Buy Goods Till');
assert.match(checkout, /STERMONT ARCADE/, 'Checkout must show the Safaricom recipient business name');
assert.match(checkout, /Buy Goods and Services/, 'Checkout must use Safaricom Buy Goods instructions');
assert.doesNotMatch(checkout, /714777|0748888230/, 'Retired Paybill details must not appear in checkout');
assert.match(checkout, /https:\/\/wa\.me\/254789514060/, 'checkout WhatsApp support must use the official customer-care number');
assert.match(read('seo-blog-chrome.mjs'), /replaceAll\(LEGACY_PHONE_COMPACT/, 'blog generator must repair existing legacy phone references during build');

console.log('OK: retired customer-care number removed from maintained sources; Safaricom Buy Goods Till 7404546 shown with the correct merchant name.');
