import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../receipt.js', import.meta.url), 'utf8');
const context = {
  window: {},
  document: {},
  localStorage: { getItem: () => null }
};
vm.runInNewContext(source, context, { filename: 'receipt.js' });
const quote = context.window.STM_RECEIPT.quote;

const base = {
  client_name: 'Test Client',
  vat_rate: 16,
  vat_inclusive: true,
  items: [{ name: 'Test item', qty: 1, price: 116, disc: 0 }]
};

test('16% VAT is correctly extracted from VAT-inclusive prices', () => {
  const result = quote.calc(base);
  assert.equal(result.subtotal, 116);
  assert.equal(result.vat_amount, 16);
  assert.equal(result.net, 100);
  assert.equal(result.total, 116);
});

test('16% VAT is added correctly to VAT-exclusive prices', () => {
  const result = quote.calc({ ...base, vat_inclusive: false, items: [{ name: 'Test item', qty: 1, price: 100 }] });
  assert.equal(result.subtotal, 100);
  assert.equal(result.vat_amount, 16);
  assert.equal(result.total, 116);
});

test('line and overall discounts are applied before VAT', () => {
  const result = quote.calc({
    ...base,
    vat_inclusive: false,
    discount_type: 'percent',
    discount_value: 10,
    items: [{ name: 'Test item', qty: 2, price: 100, disc: 10 }]
  });
  assert.equal(result.subtotal, 180);
  assert.equal(result.discount_amount, 18);
  assert.equal(result.vat_amount, 26);
  assert.equal(result.total, 188);
});

test('quotation validation rejects zero or negative quantities', () => {
  assert.throws(() => quote.validate({ ...base, items: [{ name: 'Test item', qty: 0, price: 100 }] }), /quantity greater than zero/);
});

test('quotation validation rejects VAT rates outside 0–100%', () => {
  assert.throws(() => quote.validate({ ...base, vat_rate: 101 }), /VAT rate must be between/);
});

test('quotation validation accepts a valid standard-rate quotation', () => {
  assert.doesNotThrow(() => quote.validate(base));
});
