// Tests missing product/category routes always recover into the live mobile shell.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html = readFileSync('404.html', 'utf8');
const m = html.match(/<script>[\s\S]*?Missing product\/category documents[\s\S]*?<\/script>/);
assert.ok(m, '404.html must contain the missing product/category fallback');
const code = m[0].replace(/^<script>/, '').replace(/<\/script>$/, '');
assert.ok(html.indexOf('Missing product/category documents') < html.indexOf('</head>'), 'fallback must run in head');
assert.ok(/<meta name="robots" content="noindex">/.test(html), '404 page must stay noindex');
const run = pathname => { let to = null; vm.runInNewContext(code, { location: { pathname, search: '?ref=share', hash: '#pack', replace: u => { to = u; } } }); return to; };
const cases = [
  ['/p/belt-480-sc-insecticide-50ml.html', '/?product=belt-480-sc-insecticide-50ml&ref=share#pack'],
  ['/p/alto-100-sl-fungicide-250ml.htm', '/?product=alto-100-sl-fungicide-250ml&ref=share#pack'],
  ['/p/Some-Slug-2.HTML', '/?product=Some-Slug-2&ref=share#pack'],
  ['/c/crop-insecticides.html', '/?cat=crop-insecticides&ref=share#pack'],
  ['/c/Some-Category.htm', '/?cat=Some-Category&ref=share#pack'],
  ...['/p/abc-1', '/p/abc-1/', '/p/abc-1.html/', '/p/abc-1.html.', '/p/abc-1.html)', '/p/abc-1.html*', '/p/abc-1.html%29', '/product/abc-1', '/products/abc-1.html'].map(u => [u, '/?product=abc-1&ref=share#pack']),
  ['/c/seeds/', '/?cat=seeds&ref=share#pack'],
  ['/p/', null], ['/p/x/y.html', null], ['/blog/missing.html', null],
  ['/random.html', null], ['/p/..%2f..%2fevil.html', null], ['/p/a b.html', null], ['/p/<script>.html', null]
];
for (const [path, want] of cases) assert.equal(run(path), want, path + ' -> ' + want);
console.log('OK: ' + cases.length + ' missing-route fallback cases');
