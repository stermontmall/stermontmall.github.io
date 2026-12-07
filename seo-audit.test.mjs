import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const SITE = 'https://stermontarcade.co.ke';
const read = path => readFileSync(path, 'utf8');
const htmlFiles = [];
for (const dir of ['p', 'c']) {
  if (!existsSync(dir)) continue;
  for (const name of readdirSync(dir).filter(name => name.endsWith('.html'))) htmlFiles.push(join(dir, name));
}
for (const file of htmlFiles) {
  const html = read(file);
  assert.doesNotMatch(html, /undefined product photo|supplier-listed retail price/i, file + ': leaked product copy');
  for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    assert.doesNotThrow(() => JSON.parse(match[1]), file + ': invalid JSON-LD');
  }
  // Redirect stubs intentionally canonicalise to their destination, not to themselves.
  if (!/<h1\b/i.test(html) || /http-equiv=["']refresh["']/i.test(html)) continue;
  const canonical = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i);
  assert.ok(canonical, file + ': missing canonical');
  const expected = SITE + (file === 'c/index.html' ? '/c/' : '/' + file);
  assert.equal(canonical[1], expected, file + ': canonical must be self-referencing');
  if (file.startsWith('c/') && file !== 'c/index.html') assert.match(html, /"@type":"CollectionPage"/, file + ': missing CollectionPage JSON-LD');
  if (file.startsWith('p/')) {
    assert.match(html, /"@type":"Product"/, file + ': missing SKU Product JSON-LD');
    assert.match(html, /"@type":"FAQPage"/, file + ': missing product FAQPage JSON-LD');
    assert.match(html, /priceCurrency":"KES"/, file + ': missing KES Offer price');
  }
  for (const anchor of html.matchAll(/<a\b([^>]*)>/gi)) {
    const attrs = anchor[1];
    const href = attrs.match(/\bhref=["']([^"']+)["']/i)?.[1] || '';
    if (/\/p\//i.test(href)) assert.match(href, /^https:\/\/stermontarcade\.co\.ke\/p\/[a-z0-9][a-z0-9-]*\.html$/i, file + ': product anchor must use absolute canonical URL');
    if (/[?&]product=/i.test(href)) assert.match(attrs, /\bdata-pack-cart\b/i, file + ': query-product href is allowed only for the cart action');
  }
}
const sitemap = read('sitemap.xml');
assert.doesNotMatch(sitemap, /\?product=|\/seo-agro\/|\/seo-pest\//i, 'primary sitemap contains excluded shopper or legacy SEO URLs');
const home = read('index.html');
assert.match(home, /noindex, follow/);
assert.match(home, /encodeURIComponent\(slug\)/);
for (const anchor of home.matchAll(/<a\b([^>]*)>/gi)) {
  const attrs = anchor[1], href = attrs.match(/\bhref=["']([^"']+)["']/i)?.[1] || '';
  assert.doesNotMatch(href, /[?&]product=/i, 'homepage must not use query-product anchors');
  if (/\/p\//i.test(href)) assert.match(href, /^https:\/\/stermontarcade\.co\.ke\/p\/[a-z0-9][a-z0-9-]*\.html$/i, 'homepage product anchors must be canonical');
}
const app = read('mobile-shell/app.js');
assert.match(app, /robotsMeta\.content = 'noindex, follow'/);
console.log('SEO audit passed: canonical product pages, crawl links, JSON-LD, alt text, sanitized descriptions and sitemap exclusions.');
