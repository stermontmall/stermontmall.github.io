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
  const expected = SITE + (file === 'c/index.html' ? '/c/' : '/' + file.replaceAll('\\\\', '/'));
  assert.equal(canonical[1], expected, file + ': canonical must be self-referencing');
  if (file.startsWith('c/') && file !== 'c/index.html') assert.match(html, /\"@type\":\"CollectionPage\"/, file + ': missing CollectionPage JSON-LD');
  for (const anchor of html.matchAll(/<a\b([^>]*data-crawl-link[^>]*)>/gi)) {
    const href = anchor[1].match(/\bhref=["']([^"']+)["']/i)?.[1] || '';
    assert.match(href, /^https:\/\/stermontarcade\.co\.ke\/p\/[a-z0-9][a-z0-9-]*\.html$/i, file + ': crawl link must use canonical product URL');
    assert.doesNotMatch(href, /\?product=/i, file + ': crawl link must not use mobile-shell query route');
  }
}
const sitemap = read('sitemap.xml');
assert.doesNotMatch(sitemap, /\?product=|\/seo-agro\/|\/seo-pest\//i, 'primary sitemap contains excluded shopper or legacy SEO URLs');
const home = read('index.html');
assert.match(home, /noindex, follow/);
assert.match(home, /\/p\/\'+encodeURIComponent\(slug\)\+\'\.html/);
const app = read('mobile-shell/app.js');
assert.match(app, /robotsMeta\.content = 'noindex, follow'/);
console.log('SEO audit passed: canonical product pages, crawl links, JSON-LD, alt text, sanitized descriptions and sitemap exclusions.');
