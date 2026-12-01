// Guard: category/product cross-links use canonical /p/ URLs; checkout and WhatsApp actions retain the mobile-shell route.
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
assert.ok(generator.includes('data-crawl-link href="${crawlProductLink(sl(x.id))}"'), 'related-product links must use canonical crawl URLs');
const linkNormalizer = readFileSync('product-link-normalizer.mjs', 'utf8');
assert.ok(linkNormalizer.includes('data-crawl-link'), 'final link normalization must preserve marked crawl links');
assert.ok(linkNormalizer.includes("top === 'blog' || top === 'p' || top === 'c'"), 'blog, product and category pages must retain canonical /p/ product links');
assert.ok(generator.includes('$' + '{normalizeCustomerProductLinks(body)}'));
const categoryCardMarker = 'data-crawl-link href="' + '$' + '{crawlProductLink(sl(p.id))}"';
const variantActionMarker = '$' + '{shellProductLink(v.slug || p.slug || p.id)}';
for (const marker of [categoryCardMarker, variantActionMarker]) {
  assert.ok(generator.includes(marker), 'product generator must use the correct shared product URL helper for: ' + marker);
}
assert.ok(generator.includes('<a href="' + '$' + '{shellProductLink(sl(a.to))}">Continue to the product page</a>'), 'old product addresses must forward to the current page');
assert.ok(!generator.includes('legacyPageProducts'), 'old product addresses must not be generated as duplicate full product pages');
for (const file of ['seo-related-fill.mjs','seo-pest/blog-build.mjs','blog-write.mjs','seo-kenya.mjs','services/build-services.mjs','wa-float.js']) {
  const source = readFileSync(file, 'utf8');
  const expectedHelper = file === 'seo-related-fill.mjs' ? 'crawlProductLink' : 'shellProductLink';
  assert.ok(source.includes(expectedHelper), file + ' must use the shared product URL helper');
}
const whatsappShell = readFileSync('mobile-shell/pp-whatsapp.js', 'utf8');
assert.ok(whatsappShell.includes("BASE + '/?product='"));
assert.ok(!whatsappShell.includes("BASE + '/p/'"));
assert.ok(existsSync('no-classic-hop.test.mjs'));

if (process.env.STM_CHECK_GENERATED_PRODUCT_PAGES === '1') {
  // Every active product page must have one direct static link in the explicit SEO index; the sitemap is the in-stock subset.
  const productsPage = readFileSync('products.html', 'utf8');
  const indexSection = (productsPage.match(/<section class="seo-links"[\s\S]*?<\/section>/i) || [])[0] || '';
  assert.ok(indexSection.includes('Complete product index (A to Z)'), 'products.html must contain the complete A-Z crawl index');
  const indexPaths = [...indexSection.matchAll(/href="https:\/\/stermontarcade\.co\.ke(\/p\/[a-z0-9-]+\.html)"/gi)].map(match => match[1]);
  assert.ok(!/href="\/p\//i.test(indexSection), "static products-index links must be absolute canonical /p/ URLs");
  const sitemap = readFileSync('sitemap-products.xml', 'utf8');
  const sitemapPaths = [...sitemap.matchAll(/<loc>https:\/\/stermontarcade\.co\.ke(\/p\/[a-z0-9-]+\.html)<\/loc>/gi)].map(match => match[1]);
  assert.ok(sitemapPaths.length > 0, 'product sitemap must contain product URLs');
  assert.equal(new Set(indexPaths).size, indexPaths.length, 'A-Z index must not contain duplicate product links');
  const activePaths = readdirSync('p').filter(name => name.endsWith('.html')).flatMap(name => {
    const page = readFileSync(join('p', name), 'utf8');
    return page.includes('<meta name="stm-id"') ? ['/p/' + name] : [];
  });
  assert.ok(sitemapPaths.every(path => indexPaths.includes(path)), 'every sitemap product must appear in the A-Z crawl index');
  assert.deepEqual([...indexPaths].sort(), [...activePaths].sort(), 'A-Z index links must cover every active generated product page, including temporarily out-of-stock products');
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
    if (file.startsWith('c/')) {
      const categoryCards = (body.match(/<ul\b[^>]*id=['"]category-products['"][^>]*>[\s\S]*?<\/ul>/i) || [''])[0];
      if (/href=['"](?:https:\/\/stermontarcade\.co\.ke)?\/?\?product=/i.test(categoryCards)) bad.push(file + ': category product cards must link directly to canonical /p/ URLs');
      if (categoryCards && !/href=['"]https:\/\/stermontarcade\.co\.ke\/p\/[a-z0-9-]+\.html/i.test(categoryCards)) bad.push(file + ': category product cards have no canonical product destination');
    }
    const anchors = [...body.matchAll(/<a\b([^>]*)href=(['"])(.*?)\2/gi)];
    for (const match of anchors) {
      const attrs = match[1], href = match[3];
      if (/\bdata-crawl-link\b/i.test(attrs)) {
        if (!/^https:\/\/stermontarcade\.co\.ke\/p\/[a-z0-9-]+\.html(?:[?#]|$)/i.test(href)) bad.push(file + ': marked crawl anchor must use the absolute canonical /p/ URL: ' + href);
        continue;
      }
      if (/\/p\/[a-z0-9-]+\.html(?:[?#]|$)/i.test(href)) {
        if (!/^https:\/\/stermontarcade\.co\.ke\/p\/[a-z0-9-]+\.html(?:[?#]|$)/i.test(href)) bad.push(file + ': static product crawl URL is not absolute canonical: ' + href);
        if (!file.startsWith('p/') && !file.startsWith('c/') && !file.startsWith('blog/')) bad.push(file + ': product link outside an approved product/category/editorial page: ' + href);
      }
      if (/wa\.me|whatsapp/i.test(href)) {
        try {
          if (/\/p\/[a-z0-9-]+\.html(?:[?#]|$)/i.test(decodeURIComponent(href))) bad.push(file + ': WhatsApp share still contains a static SEO product URL');
        } catch {}
      }
    }
  }
  assert.deepEqual(bad, [], bad.join('\n'));
  console.log('OK: category, product and editorial product links use canonical /p/ URLs across ' + htmlFiles.length + ' HTML files; checkout actions retain the mobile-shell route');
}
 + '{crawlProductLink(sl(p.id))}"', '
  assert.ok(generator.includes(marker), 'product generator must use the mobile-shell helper for: ' + marker);
}
assert.ok(generator.includes('<a href="' + '$' + '{shellProductLink(sl(a.to))}">Continue to the product page</a>'), 'old product addresses must forward to the current page');
assert.ok(!generator.includes('legacyPageProducts'), 'old product addresses must not be generated as duplicate full product pages');
for (const file of ['seo-related-fill.mjs','seo-pest/blog-build.mjs','blog-write.mjs','seo-kenya.mjs','services/build-services.mjs','wa-float.js']) {
  const source = readFileSync(file, 'utf8');
  const expectedHelper = file === 'seo-related-fill.mjs' ? 'crawlProductLink' : 'shellProductLink';
  assert.ok(source.includes(expectedHelper), file + ' must use the shared product URL helper');
}
const whatsappShell = readFileSync('mobile-shell/pp-whatsapp.js', 'utf8');
assert.ok(whatsappShell.includes("BASE + '/?product='"));
assert.ok(!whatsappShell.includes("BASE + '/p/'"));
assert.ok(existsSync('no-classic-hop.test.mjs'));

if (process.env.STM_CHECK_GENERATED_PRODUCT_PAGES === '1') {
  // Every active product page must have one direct static link in the explicit SEO index; the sitemap is the in-stock subset.
  const productsPage = readFileSync('products.html', 'utf8');
  const indexSection = (productsPage.match(/<section class="seo-links"[\s\S]*?<\/section>/i) || [])[0] || '';
  assert.ok(indexSection.includes('Complete product index (A to Z)'), 'products.html must contain the complete A-Z crawl index');
  const indexPaths = [...indexSection.matchAll(/href="https:\/\/stermontarcade\.co\.ke(\/p\/[a-z0-9-]+\.html)"/gi)].map(match => match[1]);
  assert.ok(!/href="\/p\//i.test(indexSection), "static products-index links must be absolute canonical /p/ URLs");
  const sitemap = readFileSync('sitemap-products.xml', 'utf8');
  const sitemapPaths = [...sitemap.matchAll(/<loc>https:\/\/stermontarcade\.co\.ke(\/p\/[a-z0-9-]+\.html)<\/loc>/gi)].map(match => match[1]);
  assert.ok(sitemapPaths.length > 0, 'product sitemap must contain product URLs');
  assert.equal(new Set(indexPaths).size, indexPaths.length, 'A-Z index must not contain duplicate product links');
  const activePaths = readdirSync('p').filter(name => name.endsWith('.html')).flatMap(name => {
    const page = readFileSync(join('p', name), 'utf8');
    return page.includes('<meta name="stm-id"') ? ['/p/' + name] : [];
  });
  assert.ok(sitemapPaths.every(path => indexPaths.includes(path)), 'every sitemap product must appear in the A-Z crawl index');
  assert.deepEqual([...indexPaths].sort(), [...activePaths].sort(), 'A-Z index links must cover every active generated product page, including temporarily out-of-stock products');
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
      const attrs = match[1], href = match[3];
      if (/\bdata-crawl-link\b/i.test(attrs)) {
        if (!/^https:\/\/stermontarcade\.co\.ke\/p\/[a-z0-9-]+\.html(?:[?#]|$)/i.test(href)) bad.push(file + ': marked crawl anchor must use the absolute canonical /p/ URL: ' + href);
        continue;
      }
      if (/\/p\/[a-z0-9-]+\.html(?:[?#]|$)/i.test(href)) {
        if (!/^https:\/\/stermontarcade\.co\.ke\/p\/[a-z0-9-]+\.html(?:[?#]|$)/i.test(href)) bad.push(file + ': static product crawl URL is not absolute canonical: ' + href);
        if (!file.startsWith('p/')) bad.push(file + ': customer anchor still points to static SEO product URL: ' + href);
      }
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
 + '{shellProductLink(v.slug || p.slug || p.id)}']) {
  assert.ok(generator.includes(marker), 'product generator must use the mobile-shell helper for: ' + marker);
}
assert.ok(generator.includes('<a href="' + '$' + '{shellProductLink(sl(a.to))}">Continue to the product page</a>'), 'old product addresses must forward to the current page');
assert.ok(!generator.includes('legacyPageProducts'), 'old product addresses must not be generated as duplicate full product pages');
for (const file of ['seo-related-fill.mjs','seo-pest/blog-build.mjs','blog-write.mjs','seo-kenya.mjs','services/build-services.mjs','wa-float.js']) {
  const source = readFileSync(file, 'utf8');
  const expectedHelper = file === 'seo-related-fill.mjs' ? 'crawlProductLink' : 'shellProductLink';
  assert.ok(source.includes(expectedHelper), file + ' must use the shared product URL helper');
}
const whatsappShell = readFileSync('mobile-shell/pp-whatsapp.js', 'utf8');
assert.ok(whatsappShell.includes("BASE + '/?product='"));
assert.ok(!whatsappShell.includes("BASE + '/p/'"));
assert.ok(existsSync('no-classic-hop.test.mjs'));

if (process.env.STM_CHECK_GENERATED_PRODUCT_PAGES === '1') {
  // Every active product page must have one direct static link in the explicit SEO index; the sitemap is the in-stock subset.
  const productsPage = readFileSync('products.html', 'utf8');
  const indexSection = (productsPage.match(/<section class="seo-links"[\s\S]*?<\/section>/i) || [])[0] || '';
  assert.ok(indexSection.includes('Complete product index (A to Z)'), 'products.html must contain the complete A-Z crawl index');
  const indexPaths = [...indexSection.matchAll(/href="https:\/\/stermontarcade\.co\.ke(\/p\/[a-z0-9-]+\.html)"/gi)].map(match => match[1]);
  assert.ok(!/href="\/p\//i.test(indexSection), "static products-index links must be absolute canonical /p/ URLs");
  const sitemap = readFileSync('sitemap-products.xml', 'utf8');
  const sitemapPaths = [...sitemap.matchAll(/<loc>https:\/\/stermontarcade\.co\.ke(\/p\/[a-z0-9-]+\.html)<\/loc>/gi)].map(match => match[1]);
  assert.ok(sitemapPaths.length > 0, 'product sitemap must contain product URLs');
  assert.equal(new Set(indexPaths).size, indexPaths.length, 'A-Z index must not contain duplicate product links');
  const activePaths = readdirSync('p').filter(name => name.endsWith('.html')).flatMap(name => {
    const page = readFileSync(join('p', name), 'utf8');
    return page.includes('<meta name="stm-id"') ? ['/p/' + name] : [];
  });
  assert.ok(sitemapPaths.every(path => indexPaths.includes(path)), 'every sitemap product must appear in the A-Z crawl index');
  assert.deepEqual([...indexPaths].sort(), [...activePaths].sort(), 'A-Z index links must cover every active generated product page, including temporarily out-of-stock products');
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
      const attrs = match[1], href = match[3];
      if (/\bdata-crawl-link\b/i.test(attrs)) {
        if (!/^https:\/\/stermontarcade\.co\.ke\/p\/[a-z0-9-]+\.html(?:[?#]|$)/i.test(href)) bad.push(file + ': marked crawl anchor must use the absolute canonical /p/ URL: ' + href);
        continue;
      }
      if (/\/p\/[a-z0-9-]+\.html(?:[?#]|$)/i.test(href)) {
        if (!/^https:\/\/stermontarcade\.co\.ke\/p\/[a-z0-9-]+\.html(?:[?#]|$)/i.test(href)) bad.push(file + ': static product crawl URL is not absolute canonical: ' + href);
        if (!file.startsWith('p/')) bad.push(file + ': customer anchor still points to static SEO product URL: ' + href);
      }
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
