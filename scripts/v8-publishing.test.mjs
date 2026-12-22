import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { groupByName, isNonProductImage, fetchRetry } from './photo-candidates.mjs';
import { priceFor, validateBatch } from './v8-validate-batch.mjs';

assert.equal(groupByName(['a|https://x/1', 'a|https://y/2'], (s) => s).get('a').length, 2);
assert.ok(isNonProductImage('https://agroduka.ke/images/logos/9/Agroduka_Logo.jpg'));
assert.ok(isNonProductImage('https://kejanicleaning.co.ke/wp-content/uploads/kejanicleaning.co.ke-kejani.png'));
assert.ok(!isNonProductImage('https://shop.oshochem.com/wp-content/uploads/Nimbecidine.png'));
let n = 0;
const r = await fetchRetry('https://x', {}, { waitMs: 1, fetchFn: async () => ({ status: ++n < 3 ? 503 : 200 }) });
assert.equal(r.status, 200);
for (const [c, p] of [[99, 450], [100, 499], [300, 999], [350, 450], [600, 1300], [800, 1500], [1500, 2500], [1999, 2999], [2000, 3350], [5001, 7299]]) assert.equal(priceFor(c), p, `cost ${c}`);
assert.equal(priceFor(0), null);
const good = { name: 'X', slug: 'x', cost: 500, price: 1300, attributes: { source_type: 'quote', source_url: 'https://s' }, description: 'word '.repeat(800), meta_title: 't', meta_description: 'd', keywords: ['a', 'b', 'c', 'd', 'e'], alt_text: 'a', images: ['https://ik.imagekit.io/w6hxfnwmw/products/x.jpg'] };
assert.ok(validateBatch([good])[0].ok);
assert.ok(!validateBatch([{ ...good, description: good.description + ' from Jumia' }])[0].ok);
assert.ok(!validateBatch([{ ...good, description: 'short' }])[0].ok);

// Regression guard: uploader must not reference the removed pendingLines variable.
const uploaderSource = readFileSync(new URL('./upload-product-photos-to-imagekit.mjs', import.meta.url), 'utf8');
assert.match(uploaderSource, /pendingNames\.length/);
assert.doesNotMatch(uploaderSource, /pendingLines/);

console.log('v8 publishing tests passed');
