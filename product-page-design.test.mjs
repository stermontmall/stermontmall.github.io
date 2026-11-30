// Run: node product-page-design.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const generator = readFileSync('generate-products.mjs','utf8');
const workflow = readFileSync('.github/workflows/product-pages.yml','utf8');
const css = generator.slice(generator.indexOf('const CSS = `'), generator.indexOf('`;\n\nconst shell'));
assert.ok(css.includes('--brand:#6d28d9') && css.includes('background:var(--wash)'), 'product pages use the modern storefront palette');
assert.ok(css.includes('.pg>div:first-child') && css.includes('border-radius:24px'), 'product photo and purchase details sit inside a modern product card');
assert.ok(css.includes('grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr)'), 'desktop product layout uses a balanced two-column grid');
assert.ok(css.includes('backdrop-filter:blur(12px)') && css.includes('.stk'), 'mobile sticky purchase bar remains styled');
assert.ok(!css.includes('background:#faf9fd') && !css.includes('max-width:920px'), 'legacy narrow classic-HTML styling is removed');
assert.ok(workflow.includes('node product-page-design.test.mjs'), 'design regression test runs in CI');
console.log('product-page-design tests passed');

// Product silo links must create crawlable edges between canonical /p/ pages.
assert.ok(generator.includes("const crawlProductLink = slug => `${SITE}/p/${encodeURIComponent(slug)}.html`"));
assert.ok(generator.includes('related.map(x => `<a href="${crawlProductLink(sl(x.id))}">'));
assert.ok(generator.includes('related.slice(0,6).map(x => `<a href="${crawlProductLink(sl(x.id))}">'));
console.log('canonical product crawl-link tests passed');
