// Stermont Arcade - keeps the blog index and sitemap.xml in step with the posts in /blog/.
// 2026-12-21: regenerate against latest main and retry concurrent-safe publishing.
// Runs from .github/workflows/blog-build.yml whenever a blog post is added or edited (no installs needed, Node 18+).
// Safe by design: it only rewrites the post list between the markers in blog/index.html and the /blog/ entries in sitemap.xml,
// it never touches product pages, and it writes nothing when nothing changed.
import './seo-blog-chrome.mjs';   // 2026-11-05: shell top bar + bottom nav on every blog page (same page for everyone). Remove this line to stop.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { normalizeCategoryLinks } from './category-link-normalizer.mjs';
const productLinks = createRequire(import.meta.url)('./product-links.js');
const crawlProductLink = productLinks.crawlProductLink;

const SITE = 'https://stermontarcade.co.ke';
const START = '<!--BLOG-POSTS-START-->', END = '<!--BLOG-POSTS-END-->';
// A post goes under the first group whose keywords appear in its file name. Anything else lands in "More guides".
const GROUPS = [
  ['Shopping online', ['mpesa', 'delivery', 'order', 'shopping', 'payment', 'checkout']],
  ['Electronics and appliances', ['tv', 'fridge', 'washing', 'fryer', 'laptop', 'phone', 'solar', 'cooker', 'microwave', 'blender', 'appliance', 'appliances']],
  ['Pest control', ['bed', 'bug', 'bugs', 'roach', 'roaches', 'cockroach', 'cockroaches', 'rat', 'rats', 'mouse', 'mice', 'rodent', 'rodents', 'mosquito', 'mosquitoes', 'termite', 'termites', 'pest', 'fumigation', 'ants', 'flies', 'flea', 'fleas', 'tick', 'ticks', 'wasp', 'wasps', 'bee', 'bats', 'bat', 'snake', 'snakes', 'disinfection', 'disinfect', 'grain', 'weevil', 'weevils', 'stored', 'insecticide', 'spray']]
];
const OTHER = 'More guides';
const today = new Date().toISOString().slice(0, 10);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };

if (!existsSync('blog')) { console.log('No blog folder - nothing to do.'); process.exit(0); }

// ---- read every published post ----
const posts = [];
const blogCrawlProducts = existsSync('p')
  ? readdirSync('p').filter(file => file.endsWith('.html')).flatMap(file => {
      const productHtml = readFileSync('p/' + file, 'utf8');
      if (!productHtml.includes('<meta name="stm-id"') || !/<meta name="robots" content="index/i.test(productHtml)) return [];
      const match = productHtml.match(/<h1>([\s\S]*?)<\/h1>/i);
      if (!match) return [];
      const name = match[1].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').trim();
      return name ? [{ slug: file.replace(/\.html$/i, ''), name }] : [];
    })
  : [];
// Rebuild source blog articles, index and sitemap when editorial guide content is refreshed.
const addBlogProductCrawlLinks = html => {
  const marker = '<!--stm-blog-crawl-products-->';
  const visible = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').toLowerCase();
  const products = blogCrawlProducts.filter(product => visible.includes(product.name.toLowerCase())).slice(0, 6);
  if (!products.length || !html.includes('</main>')) return html;
  const block = marker + '<section class="seo-links" aria-label="Products discussed in this guide"><h2>Products discussed in this guide</h2><ul>' +
    products.map(product => '<li><a data-crawl-link href="' + crawlProductLink(product.slug) + '">' + esc(product.name) + '</a></li>').join('') +
    '</ul></section>';
  const start = html.indexOf(marker), end = start >= 0 ? html.indexOf('</section>', start) + 10 : -1;
  if (start >= 0 && end > start) return html.slice(0, start) + block + html.slice(end);
  return html.replace('</main>', block + '</main>');
};
const normalizePostProductLinks = html => {
  html = normalizeCategoryLinks(html);
  const headEnd = html.indexOf('</head>');
  if (headEnd < 0) return html;
  const head = html.slice(0, headEnd + 7);
  let body = html.slice(headEnd + 7);
  const preserved = [];
  const hold = value => { preserved.push(value); return '__STM_PRESERVED_' + (preserved.length - 1) + '__'; };
  // Product crawl anchors are normalised to absolute canonical /p/ URLs; customer-action WhatsApp links are rewritten separately.
  // Normalise both relative and absolute product crawl anchors to the one canonical absolute /p/ URL.
  body = body.replace(/\bhref=(["'])(?:https:\/\/stermontarcade\.co\.ke)?\/p\/([^"'?#]+)\.html(?:[?#][^"']*)?\1/gi,
    (_m, quote, slug) => { try { return 'href=' + quote + crawlProductLink(decodeURIComponent(slug)) + quote; } catch { return _m; } });
  body = body.replace(/\bhref=(["'])(https:\/\/wa\.me\/[^"']+)\1/gi, (m, quote, value) => {
    try {
      const url = new URL(value), message = url.searchParams.get('text') || '';
      const next = message.replace(/https:\/\/stermontarcade\.co\.ke\/p\/([^/?#]+)\.html(?:#[^\s]*)?/g,
        (match, productSlug) => crawlProductLink(decodeURIComponent(productSlug)));
      if (next !== message) url.searchParams.set('text', next);
      return 'href=' + quote + url.toString() + quote;
    } catch { return m; }
  });
  body = body.replace(/<a\b([^>]*)>/gi, (tag, attrs) =>
    /href=["']https:\/\/stermontarcade\.co\.ke\/p\//i.test(attrs) && !/\bdata-crawl-link\b/i.test(attrs)
      ? '<a data-crawl-link ' + attrs + '>' : tag);
  body = body.replace(/__STM_PRESERVED_(\d+)__/g, (m, index) => preserved[Number(index)] || m);
  return head + body;
};
for (const f of readdirSync('blog').filter(f => f.endsWith('.html') && f !== 'index.html').sort()) {
  const file = `blog/${f}`;
  const original = readFileSync(file, 'utf8');
  const h = addBlogProductCrawlLinks(normalizePostProductLinks(original));
  if (h !== original) writeFileSync(file, h);
  const slug = f.replace(/\.html$/, '');
  if (/<meta name=["']robots["'] content=["'][^"']*noindex/i.test(h)) { console.log(`Skipping ${f} (noindex).`); continue; }
  const h1 = (h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1];
  if (!h1) { console.log(`Skipping ${f}: no <h1> heading found.`); continue; }
  const meta = re => { const m = h.match(re); return m ? (m[1] || m[2] || '') : ''; };
  const desc = unesc(meta(/<meta property=["']og:description["'] content=(?:"([^"]*)"|'([^']*)')/i) || meta(/<meta name=["']description["'] content=(?:"([^"]*)"|'([^']*)')/i));
  const published = (h.match(/"datePublished":"(\d{4}-\d{2}-\d{2})/) || [])[1] || '';
  const modified = (h.match(/"dateModified":"(\d{4}-\d{2}-\d{2})/) || [])[1] || published;
  const tokens = slug.split('-');
  const group = (GROUPS.find(([, keys]) => keys.some(k => tokens.includes(k))) || [OTHER])[0];
  posts.push({ slug, loc: `${SITE}/blog/${f}`, title: unesc(h1.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()), desc: clip(desc, 160), published, modified, group });
}
if (!posts.length) { console.log('No blog posts found - leaving index and sitemap alone.'); process.exit(0); }

// ---- blog/index.html: rewrite only the part between the markers ----
{
  const order = [...GROUPS.map(g => g[0]), OTHER];
  const hub = `<section class="box pest-control-hub"><h2>Need professional pest-control help?</h2><p>Our dedicated <a href="/pest-control/">pest-control and fumigation directory</a> explains residential, hotel, commercial, bed bug, termite and rodent services across Kenya. For practical prevention and treatment guidance, visit the <a href="/pest-control/blog/">Pest Control Advice Centre</a>. To request a quotation, share your town, property type and pest concern.</p></section>\n`;
  const html = hub + order.map(g => {
    const list = posts.filter(p => p.group === g).sort((a, b) => (b.published || '').localeCompare(a.published || '') || a.title.localeCompare(b.title));
    return list.length ? `<h2>${esc(g)}</h2>\n` + list.map(p => `<div class="box"><a href="/blog/${p.slug}.html">${esc(p.title)}</a>${p.desc ? `<p>${esc(p.desc)}</p>` : ''}</div>`).join('\n') : '';
  }).filter(Boolean).join('\n');
  const idx = readFileSync('blog/index.html', 'utf8');
  const a = idx.indexOf(START), b = idx.indexOf(END);
  if (a < 0 || b < a) console.log('blog/index.html has no post markers - leaving it alone.');
  else {
    const next = idx.slice(0, a + START.length) + '\n' + html + '\n' + idx.slice(b);
    if (next !== idx) { writeFileSync('blog/index.html', next); console.log(`Updated blog/index.html (${posts.length} posts).`); } else console.log('blog/index.html already up to date.');
  }
}

// ---- sitemap.xml: rewrite only the /blog/ entries ----
if (existsSync('sitemap.xml')) {
  const sm0 = readFileSync('sitemap.xml', 'utf8'), oldMod = {}, MARK = '@@BLOG@@';
  let first = true;
  let sm = sm0.replace(/[ \t]*<url>[\s\S]*?<\/url>\n?/g, blk => {
    const loc = (blk.match(/<loc>([^<]+)<\/loc>/) || [])[1] || '';
    if (loc !== `${SITE}/blog/` && !loc.startsWith(`${SITE}/blog/`)) return blk;
    oldMod[loc] = (blk.match(/<lastmod>([^<]+)<\/lastmod>/) || [])[1];
    if (first) { first = false; return MARK; }
    return '';
  });
  if (!sm.includes(MARK)) sm = sm.replace('</urlset>', MARK + '</urlset>');
  const blk = (loc, mod, freq, pr) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${mod}</lastmod>\n    <changefreq>${freq}</changefreq>\n    <priority>${pr}</priority>\n  </url>\n`;
  const mods = posts.map(p => p.modified || oldMod[p.loc] || today);
  const entries = blk(`${SITE}/blog/`, [...mods].sort().pop(), 'weekly', '0.7') + posts.map((p, i) => blk(p.loc, mods[i], 'monthly', '0.6')).join('');
  sm = sm.replace(MARK, () => entries);
  if (sm !== sm0) { writeFileSync('sitemap.xml', sm); console.log('Updated sitemap.xml.'); } else console.log('sitemap.xml already up to date.');
}
