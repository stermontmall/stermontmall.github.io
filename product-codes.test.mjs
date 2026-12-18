import assert from 'node:assert/strict';
import fs from 'node:fs';

const generator = fs.readFileSync('generate-products.mjs', 'utf8');
const admin = fs.readFileSync('neon-admin.html', 'utf8');
const css = fs.readFileSync('pages.css', 'utf8');

assert.match(generator, /id,product_code,created_at/,
  'The public product query must fetch product_code for every generated page');
assert.match(generator, /sku:\s*String\(p\.product_code \|\| ''\)/,
  'Single-product JSON-LD must never fall back to a database UUID');
assert.match(generator, /sku:\s*String\(v\.product_code \|\| p\.product_code \|\| ''\)/,
  'Variant JSON-LD must never fall back to a database UUID');
assert.match(generator, /titleVariant[\s\S]*?comparePackVariants/,
  'The selected default variant must be deterministic and shared by initial title and price');
assert.match(generator, /data-pack-unit/,
  'Variant unit label must be present and update with the selected pack');
assert.match(generator, /baseTitle\+' – '\+v\.label/,
  'Variant switching must update the H1 title suffix');
assert.match(generator, /text-decoration:none!important/,
  'Variant option labels must explicitly suppress strikethrough in every state');
assert.match(generator, /Code: \$\{esc\(v\.product_code \|\| p\.product_code \|\| ''\)\}/,
  'Each pack-size option must use a human-readable SKU and never a UUID');
assert.ok(generator.includes('.pack-option[aria-checked="true"]') && generator.includes('.pack-option[data-selected="true"]'), 'Inline product CSS must cover all selected pack states');
assert.ok(css.includes('.pack-option[aria-checked="true"]') && css.includes('.pack-option[data-selected="true"]'), 'Shared CSS must cover all selected pack states');
assert.ok(css.includes('.compare-at-price') && css.includes('line-through !important'), 'Only explicit compare-at prices may use line-through');
assert.ok(generator.includes('Product code:</b>'),
  'Product pages must visibly display the permanent product code');

assert.match(admin, /Permanent product code/,
  'Neon admin must label the permanent product-code field');
assert.match(admin, /name="product_code"/,
  'Neon admin product form must expose the product_code field');

console.log('PASS: Human-readable SKUs, variant title/unit synchronization, and variant label decoration guards are present.');
