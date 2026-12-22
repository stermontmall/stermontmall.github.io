import assert from 'node:assert/strict';
import { selectOverrideTitle, selectOverrideDescription } from './seo-override-guard.mjs';

assert.equal(selectOverrideTitle('Valid product title in Kenya', 'Generated fallback'), 'Valid product title in Kenya');
assert.equal(selectOverrideTitle('x'.repeat(61), 'Generated fallback'), 'Generated fallback');
assert.equal(selectOverrideTitle('', 'Generated fallback'), 'Generated fallback');

const generated = 'A complete product-specific description with the key product detail, Kenya availability and M-Pesa checkout information.';
assert.ok(generated.length >= 120 && generated.length <= 155);
assert.equal(selectOverrideDescription('Too short.', generated), generated);
assert.equal(selectOverrideDescription('x'.repeat(156), generated), generated);
assert.equal(selectOverrideDescription(generated, 'fallback'), generated);
assert.equal(selectOverrideDescription('  '+generated.replace(/ /g, '   ')+'  ', 'fallback'), generated);

console.log('SEO override length guards passed.');
