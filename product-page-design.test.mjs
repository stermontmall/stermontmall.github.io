// Run: node product-page-design.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { selectTitleVariant } from './product-variant-selection.mjs';
const generator = readFileSync('generate-products.mjs','utf8');
const workflow = readFileSync('.github/workflows/product-pages.yml','utf8');
const css = generator.slice(generator.indexOf('const CSS = `'), generator.indexOf('`;\n\nconst shell'));
const shellHtml = readFileSync('index.html','utf8');
const shellApp = readFileSync('mobile-shell/app.js','utf8');
assert.ok(css.includes('--brand:#6d28d9') && css.includes('background:var(--wash)'), 'product pages use the modern storefront palette');
assert.ok(css.includes('.pg>div:first-child') && css.includes('border-radius:24px'), 'product photo and purchase details sit inside a modern product card');
assert.ok(css.includes('grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr)'), 'desktop product layout uses a balanced two-column grid');
assert.ok(css.includes('backdrop-filter:blur(12px)') && css.includes('.stk'), 'mobile sticky purchase bar remains styled');
assert.ok(css.includes('aspect-ratio:auto;max-height:none;object-fit:contain'), 'generated product photos retain their full natural proportions');
assert.ok(generator.includes('.pack-option-title,.pack-option-price,.pack-option-code{ text-decoration:none!important;text-decoration-line:none!important'), 'all pack labels, prices and codes explicitly disable strikethrough');
assert.ok(generator.includes('class="pack-option-title" style="text-decoration:none!important;text-decoration-line:none!important"'), 'pack labels carry an inline anti-strikethrough guard against inherited mobile-shell styles');
assert.ok(shellHtml.includes('aspect-ratio:auto;max-height:none;overflow:visible'), 'mobile product photo stage does not clip tall images');
assert.ok(shellApp.includes('fullPhoto ? "display:block;width:auto;height:auto;max-width:100%;max-height:60dvh;object-fit:contain'), 'mobile product detail images show the complete source photo');
assert.ok(!css.includes('background:#faf9fd') && !css.includes('max-width:920px'), 'legacy narrow classic-HTML styling is removed');
assert.ok(workflow.includes('node product-page-design.test.mjs'), 'design regression test runs in CI');
const duduthrinPacks = [
  { id: '50ml', slug: 'duduthrin-1-75ec-50ml', variant_label: '50 ml', product_code: 'PEST-DUDUTHRIN-1-75EC-50ML', price: 499 },
  { id: '100ml', slug: 'duduthrin-1-75ec-100ml', variant_label: '100 ml', product_code: 'PEST-DUDUTHRIN-1-75EC-100ML', price: 999 },
  { id: '500ml', slug: 'duduthrin-1-75ec-500ml', variant_label: '500 ml', product_code: 'PEST-DUDUTHRIN-1-75EC-500ML', price: 2200 },
  { id: '1l', slug: 'duduthrin-1-75ec-1l', variant_label: '1 litre', product_code: 'PEST-DUDUTHRIN-1-75EC-1LITRE', price: 2999 }
];
const comparePackVariants = (a, b) => Number(a.variant_label.match(/[\d.]+/)[0]) - Number(b.variant_label.match(/[\d.]+/)[0]);
for (const pack of duduthrinPacks) {
  const selected = selectTitleVariant({ id: pack.id, slug: pack.slug, variants: duduthrinPacks }, comparePackVariants);
  assert.equal(selected.id, pack.id, `page ${pack.slug} selects its matching pack`);
  assert.equal(selected.product_code, pack.product_code, `page ${pack.slug} shows its matching SKU`);
  assert.equal(selected.variant_label, pack.variant_label, `page ${pack.slug} shows its matching pack label`);
}
assert.equal(selectTitleVariant({ id: 'family', variants: [{ id: 'small', variant_label: '50 ml' }, { id: 'default', is_default: true, variant_label: '100 ml' }] }, comparePackVariants).id, 'default', 'explicit default remains the fallback when the page has no matching variant');
console.log('product-page-design tests passed');
