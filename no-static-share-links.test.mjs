// Guard: customer-facing product links use /?product=; /p/ links are crawl-only.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const shellProductLink = createRequire(import.meta.url)('./product-links.js');
assert.equal(shellProductLink('premise-200-sc-termiticide-50-ml'), 'https://stermontarcade.co.ke/?product=premise-200-sc-termiticide-50-ml');
assert.equal(shellProductLink(''), 'https://stermontarcade.co.ke/');
assert.equal(shellProductLink.crawlProductLink('romectin-1-8-ec-250ml'), 'https://stermontarcade.co.ke/p/romectin-1-8-ec-250ml.html');

const helper = readFileSync('product-links.js', 'utf8');
assert.ok(helper.includes("return 'https://stermontarcade.co.ke/?product='"));
assert.ok(!helper.includes("return 'https://stermontarcade.co.ke/p/'"));

const homepage = readFileSync('index.html', 'utf8');
assert.ok(homepage.includes('<link rel="canonical" href="https://stermontarcade.co.ke/">'));
assert.ok(!homepage.includes("location.replace('/?product='"), 'product pages must not redirect away from /p/ URLs');
const homeGridRenderer = readFileSync('home-grid-ssr.mjs', 'utf8');
assert.ok(homeGridRenderer.includes('\\?product='), 'homepage SSR cards must use query product links');
assert.ok(!homeGridRenderer.includes('\\/p\\/'), 'homepage SSR cards must not use static SEO product links');
assert.ok(homepage.includes('<!-- seo-links:start -->') && homepage.includes('<!-- seo-links:end -->'));

const generator = readFileSync('generate-products.mjs', 'utf8');
assert.ok(generator.includes('const normalizeCustomerProductLinks = html =>'));
assert.ok(generator.includes('data-crawl-link href="' + '
assert.ok(generator.includes('$' + '{normalizeCustomerProductLinks(body)}'));
for (const marker of ['href="' + '$' + '{shellProductLink(sl(p.id))}"', '$' + '{shellProductLink(v.slug || p.slug || p.id)}']) {
  assert.ok(generator.includes(marker), 'product generator must use the mobile-shell helper for: ' + marker);
}
assert.ok(generator.includes('<a href="' + '$' + '{shellProductLink(sl(a.to))}">Continue to the product page</a>'), 'old product addresses must forward to the current page');
assert.ok(!generator.includes('legacyPageProducts'), 'old product addresses must not be generated as duplicate full product pages');
for (const file of ['seo-related-fill.mjs','seo-pest/blog-build.mjs','blog-write.mjs','seo-kenya.mjs','services/build-services.mjs','wa-float.js']) {
  assert.ok(readFileSync(file, 'utf8').includes('shellProductLink'), file + ' must use the shared mobile-shell URL helper');
}
const whatsappShell = readFileSync('mobile-shell/pp-whatsapp.js', 'utf8');
assert.ok(whatsappShell.includes("BASE + '/?product='"));
assert.ok(!whatsappShell.includes("BASE + '/p/'"));
assert.ok(existsSync('no-classic-hop.test.mjs'));

if (process.env.STM_CHECK_GENERATED_PRODUCT_PAGES === '1') {
  // Every sitemap product must also have one direct, crawlable link in the explicit SEO index.
  const productsPage = readFileSync('products.html', 'utf8');
  const indexSection = (productsPage.match(/<section class="seo-links"[\s\S]*?<\/section>/i) || [])[0] || '';
  assert.ok(indexSection.includes('Complete product index (A to Z)'), 'products.html must contain the complete A-Z crawl index');
  const indexPaths = [...indexSection.matchAll(/href="(\/p\/[a-z0-9-]+\.html)"/gi)].map(match => match[1]);
  const sitemap = readFileSync('sitemap-products.xml', 'utf8');
  const sitemapPaths = [...sitemap.matchAll(/<loc>https:\/\/stermontarcade\.co\.ke(\/p\/[a-z0-9-]+\.html)<\/loc>/gi)].map(match => match[1]);
  assert.ok(sitemapPaths.length > 0, 'product sitemap must contain product URLs');
  assert.equal(new Set(indexPaths).size, indexPaths.length, 'A-Z index must not contain duplicate product links');
  assert.deepEqual([...indexPaths].sort(), [...sitemapPaths].sort(), 'A-Z index links must match every sitemap product URL exactly');
  console.log('OK: complete A-Z crawl index contains all ' + sitemapPaths.length + ' product sitemap URLs');
  const htmlFiles = [];
  const collect = dir => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name), info = statSync(path);
      if (info.isDirectory()) collect(path);
      else if (name.endsWith('.html')) htmlFiles.push(path);
    }
  };
  for (const dir of ['p','c','guides','blog','services','pest-control']) collect(dir);
  for (const file of ['index.html','products.html','fashion.html','cars-for-sale.html']) if (existsSync(file)) htmlFiles.push(file);

  const bad = [];
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    let body = html.replace(/<head\b[\s\S]*?<\/head>/gi, '').replace(/<script[\s\S]*?<\/script>/gi, '');
    // Static /p links in the explicit SEO crawl-link section are intentionally retained.
    body = body.replace(/<section[^>]*class=["'][^"']*seo-links[^"']*["'][^>]*>[\s\S]*?<\/section>/gi, '');
    const anchors = [...body.matchAll(/<a\b([^>]*)href=(['"])(.*?)\2/gi)];
    for (const match of anchors) {
      const href = match[3];
      if (/\/p\/[a-z0-9-]+\.html(?:[?#]|$)/i.test(href) && !/\bdata-crawl-link\b/i.test(match[1])) bad.push(file + ': customer anchor still points to static SEO product URL without crawl marker: ' + href);
      if (/wa\.me|whatsapp/i.test(href)) {
        try {
          if (/\/p\/[a-z0-9-]+\.html(?:[?#]|$)/i.test(decodeURIComponent(href))) bad.push(file + ': WhatsApp share still contains a static SEO product URL');
        } catch {}
      }
    }
  }
  assert.deepEqual(bad, [], bad.join('\n'));
  console.log('OK: customer-facing links use mobile-shell query URLs across ' + htmlFiles.length + ' HTML files; SEO /p/ crawl links are preserved');
}
 + '{crawlProductLink(sl(x.id))}"'), 'related-product links must use canonical crawl URLs');
const linkNormalizer = readFileSync('product-link-normalizer.mjs', 'utf8');
assert.ok(linkNormalizer.includes('data-crawl-link'), 'final link normalization must preserve marked crawl links');
assert.ok(linkNormalizer.includes('canonicalProducts'), 'blog product links must retain canonical /p/ URLs');
assert.ok(generator.includes('$' + '{normalizeCustomerProductLinks(body)}'));
for (const marker of ['href="' + '$' + '{shellProductLink(sl(p.id))}"', '$' + '{shellProductLink(v.slug || p.slug || p.id)}']) {
  assert.ok(generator.includes(marker), 'product generator must use the mobile-shell helper for: ' + marker);
}
assert.ok(generator.includes('<a href="' + '$' + '{shellProductLink(sl(a.to))}">Continue to the product page</a>'), 'old product addresses must forward to the current page');
assert.ok(!generator.includes('legacyPageProducts'), 'old product addresses must not be generated as duplicate full product pages');
for (const file of ['seo-related-fill.mjs','seo-pest/blog-build.mjs','blog-write.mjs','seo-kenya.mjs','services/build-services.mjs','wa-float.js']) {
  assert.ok(readFileSync(file, 'utf8').includes('shellProductLink'), file + ' must use the shared mobile-shell URL helper');
}
const whatsappShell = readFileSync('mobile-shell/pp-whatsapp.js', 'utf8');
assert.ok(whatsappShell.includes("BASE + '/?product='"));
assert.ok(!whatsappShell.includes("BASE + '/p/'"));
assert.ok(existsSync('no-classic-hop.test.mjs'));

if (process.env.STM_CHECK_GENERATED_PRODUCT_PAGES === '1') {
  // Every sitemap product must also have one direct, crawlable link in the explicit SEO index.
  const productsPage = readFileSync('products.html', 'utf8');
  const indexSection = (productsPage.match(/<section class="seo-links"[\s\S]*?<\/section>/i) || [])[0] || '';
  assert.ok(indexSection.includes('Complete product index (A to Z)'), 'products.html must contain the complete A-Z crawl index');
  const indexPaths = [...indexSection.matchAll(/href="(\/p\/[a-z0-9-]+\.html)"/gi)].map(match => match[1]);
  const sitemap = readFileSync('sitemap-products.xml', 'utf8');
  const sitemapPaths = [...sitemap.matchAll(/<loc>https:\/\/stermontarcade\.co\.ke(\/p\/[a-z0-9-]+\.html)<\/loc>/gi)].map(match => match[1]);
  assert.ok(sitemapPaths.length > 0, 'product sitemap must contain product URLs');
  assert.equal(new Set(indexPaths).size, indexPaths.length, 'A-Z index must not contain duplicate product links');
  assert.deepEqual([...indexPaths].sort(), [...sitemapPaths].sort(), 'A-Z index links must match every sitemap product URL exactly');
  console.log('OK: complete A-Z crawl index contains all ' + sitemapPaths.length + ' product sitemap URLs');
  const htmlFiles = [];
  const collect = dir => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name), info = statSync(path);
      if (info.isDirectory()) collect(path);
      else if (name.endsWith('.html')) htmlFiles.push(path);
    }
  };
  for (const dir of ['p','c','guides','blog','services','pest-control']) collect(dir);
  for (const file of ['index.html','products.html','fashion.html','cars-for-sale.html']) if (existsSync(file)) htmlFiles.push(file);

  const bad = [];
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    let body = html.replace(/<head\b[\s\S]*?<\/head>/gi, '').replace(/<script[\s\S]*?<\/script>/gi, '');
    // Static /p links in the explicit SEO crawl-link section are intentionally retained.
    body = body.replace(/<section[^>]*class=["'][^"']*seo-links[^"']*["'][^>]*>[\s\S]*?<\/section>/gi, '');
    const anchors = [...body.matchAll(/<a\b([^>]*)href=(['"])(.*?)\2/gi)];
    for (const match of anchors) {
      const href = match[3];
      if (/\/p\/[a-z0-9-]+\.html(?:[?#]|$)/i.test(href)) bad.push(file + ': customer anchor still points to static SEO product URL: ' + href);
      if (/wa\.me|whatsapp/i.test(href)) {
        try {
          if (/\/p\/[a-z0-9-]+\.html(?:[?#]|$)/i.test(decodeURIComponent(href))) bad.push(file + ': WhatsApp share still contains a static SEO product URL');
        } catch {}
      }
    }
  }
  assert.deepEqual(bad, [], bad.join('\n'));
  console.log('OK: customer-facing links use mobile-shell query URLs across ' + htmlFiles.length + ' HTML files; SEO /p/ crawl links are preserved');
}
