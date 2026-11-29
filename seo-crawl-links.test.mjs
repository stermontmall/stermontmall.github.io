// Test for seo-crawl-links.mjs: runs the script in a temporary folder with two products and one category page.
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';

const script = resolve('seo-crawl-links.mjs');
const dir = mkdtempSync(join(tmpdir(), 'crawl-links-'));
mkdirSync(join(dir, 'p')); mkdirSync(join(dir, 'c'));
const product = (name, cat, robots = 'index, follow') => `<head><meta name="robots" content="${robots}"><meta name="stm-id" content="x"></head><body><nav class="bc"><a href="https://stermontarcade.co.ke/">Home</a> › <a href="/c/${cat}.html">Cat</a> › ${name}</nav></body>`;
writeFileSync(join(dir, 'p', 'b-two.html'), product('B Two &amp; Co', 'cat-a'));
writeFileSync(join(dir, 'p', 'a-one.html'), product('A One', 'cat-a'));
writeFileSync(join(dir, 'p', 'hidden.html'), product('Hidden', 'cat-a', 'noindex, follow'));
writeFileSync(join(dir, 'p', 'stub.html'), '<html><body>redirect stub</body></html>');
writeFileSync(join(dir, 'c', 'cat-a.html'), '<html><body><main><h1>Cat A</h1></main></body></html>');
// A moved category (redirect stub, no <main>) falls back to its parent; a stub with no parent is reported, never silently dropped.
const stubPage = '<html><head><meta name="robots" content="noindex, follow"></head><body><p>This category has moved.</p></body></html>';
writeFileSync(join(dir, 'p', 'c-moved.html'), product('C Moved', 'cat-moved'));
writeFileSync(join(dir, 'c', 'cat-moved.html'), stubPage);
writeFileSync(join(dir, 'p', 'd-lost.html'), product('D Lost', 'cat-lost'));
writeFileSync(join(dir, 'c', 'cat-lost.html'), stubPage);
writeFileSync(join(dir, 'category-parent-map.json'), JSON.stringify({ 'cat-moved': 'cat-a' }));

const run = () => spawnSync(process.execPath, [script], { cwd: dir, encoding: 'utf8' });
const first = run();
assert.equal(first.status, 0, first.stderr);
const html = readFileSync(join(dir, 'c', 'cat-a.html'), 'utf8');
assert.ok(html.includes('<section class="seo-links"'), 'category page gets an seo-links section');
assert.ok(html.includes('<a href="/p/a-one.html">A One</a>') && html.includes('<a href="/p/b-two.html">B Two &amp; Co</a>'));
assert.ok(html.indexOf('/p/a-one.html') < html.indexOf('/p/b-two.html'), 'links are sorted by name');
assert.ok(!html.includes('hidden.html') && !html.includes('stub.html'), 'noindex pages and redirect stubs are not listed');
assert.ok(html.indexOf('</section>') < html.indexOf('</main>'), 'section sits inside <main>');
assert.ok(html.includes('<a href="/p/c-moved.html">C Moved</a>'), 'product in a moved category is listed on its parent page');
assert.ok(!readFileSync(join(dir, 'c', 'cat-moved.html'), 'utf8').includes('seo-links'), 'redirect stub pages are never edited');
assert.ok(!html.includes('d-lost.html'), 'product with no usable page is not listed anywhere');
assert.ok(first.stdout.includes('WARNING 1 product(s)') && first.stdout.includes('/p/d-lost.html'), 'orphan product is named in a warning');
run();
assert.equal(readFileSync(join(dir, 'c', 'cat-a.html'), 'utf8'), html, 'second run changes nothing');
console.log('OK: seo-crawl-links adds one /p/ link list per category page and is safe to run twice');
