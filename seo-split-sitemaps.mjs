import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE = 'https://stermontarcade.co.ke';
export const SITEMAP_CHILDREN = [
  'sitemap-products.xml',
  'sitemap-categories.xml',
  'sitemap-static.xml',
  'sitemap-images.xml',
  'services/sitemap-services.xml',
  'pest-control/sitemap.xml'
];
const NS = 'http://www.sitemaps.org/schemas/sitemap/0.9';
const NL = String.fromCharCode(10);

function tagValue(block, name) {
  const open = '<' + name + '>', close = '</' + name + '>';
  const start = block.indexOf(open);
  if (start < 0) return '';
  const end = block.indexOf(close, start + open.length);
  return end < 0 ? '' : block.slice(start + open.length, end).trim();
}
function extractTags(html, name) {
  const lower = html.toLowerCase(), open = '<' + name.toLowerCase();
  const tags = [];
  let at = 0;
  while ((at = lower.indexOf(open, at)) >= 0) {
    const end = html.indexOf('>', at);
    if (end < 0) break;
    tags.push(html.slice(at, end + 1));
    at = end + 1;
  }
  return tags;
}
function attr(tag, name) {
  const lower = tag.toLowerCase(), needle = name.toLowerCase() + '=';
  let at = 0;
  while ((at = lower.indexOf(needle, at)) >= 0) {
    if (at === 0 || tag[at - 1] === ' ' || tag[at - 1] === String.fromCharCode(9) || tag[at - 1] === String.fromCharCode(10)) {
      const quoteAt = at + needle.length, quote = tag[quoteAt];
      if (quote !== '"' && quote !== "'") return '';
      const end = tag.indexOf(quote, quoteAt + 1);
      return end < 0 ? '' : tag.slice(quoteAt + 1, end);
    }
    at += needle.length;
  }
  return '';
}
function canonicalAndIndexable(html, loc, site) {
  if (!html) return false;
  const lower = html.toLowerCase();
  if (lower.includes('http-equiv="refresh"') || lower.includes("http-equiv='refresh'")) return false;
  for (const meta of extractTags(html, 'meta')) {
    if (attr(meta, 'name').toLowerCase() === 'robots' && attr(meta, 'content').toLowerCase().includes('noindex')) return false;
  }
  for (const link of extractTags(html, 'link')) {
    if (!attr(link, 'rel').toLowerCase().split(' ').includes('canonical')) continue;
    try { return new URL(attr(link, 'href'), site).href === loc; } catch { return false; }
  }
  return false;
}
function fileForUrl(loc) {
  let pathname;
  try { pathname = decodeURIComponent(new URL(loc).pathname); } catch { return ''; }
  if (!pathname.startsWith('/') || pathname.split('/').includes('..')) return '';
  if (pathname === '/') return 'index.html';
  if (pathname.endsWith('/')) pathname += 'index.html';
  return pathname.slice(1);
}
function validLastmod(value) {
  return value && !Number.isNaN(Date.parse(value)) ? value : '';
}
function escapeXml(value) {
  return String(value).split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;').split('"').join('&quot;').split("'").join('&apos;');
}
function urlBlocks(xml) {
  const blocks = [];
  let at = 0;
  while ((at = xml.indexOf('<url>', at)) >= 0) {
    const end = xml.indexOf('</url>', at);
    if (end < 0) break;
    blocks.push(xml.slice(at, end + 6));
    at = end + 6;
  }
  return blocks;
}

export function buildSplitSitemaps(xml, options = {}) {
  const site = options.site || SITE;
  const exists = options.exists || existsSync;
  const read = options.read || (path => readFileSync(path, 'utf8'));
  const groups = { products: new Map(), categories: new Map(), static: new Map() };
  for (const block of urlBlocks(xml)) {
    const raw = tagValue(block, 'loc');
    if (!raw) continue;
    let url;
    try { url = new URL(raw); } catch { continue; }
    if (url.origin !== site || url.search || url.hash || url.username || url.password) continue;
    const loc = url.href, file = fileForUrl(loc);
    if (!file || !exists(file)) continue;
    let html;
    try { html = read(file); } catch { continue; }
    if (!canonicalAndIndexable(html, loc, site)) continue;
    const lastmod = validLastmod(tagValue(block, 'lastmod'));
    const key = url.pathname.startsWith('/p/') ? 'products' : url.pathname.startsWith('/c/') ? 'categories' : 'static';
    const prior = groups[key].get(loc);
    if (!prior || (lastmod && (!prior.lastmod || Date.parse(lastmod) > Date.parse(prior.lastmod)))) groups[key].set(loc, { loc, lastmod });
  }
  const sorted = key => [...groups[key].values()].sort((a, b) => a.loc.localeCompare(b.loc));
  return { products: sorted('products'), categories: sorted('categories'), static: sorted('static') };
}

export function renderUrlset(records) {
  const urls = records.map(({ loc, lastmod }) => '  <url><loc>' + escapeXml(loc) + '</loc>' + (lastmod ? '<lastmod>' + escapeXml(lastmod) + '</lastmod>' : '') + '</url>').join(NL);
  return '<?xml version="1.0" encoding="UTF-8"?>' + NL + '<urlset xmlns="' + NS + '">' + NL + urls + NL + '</urlset>' + NL;
}
function latestLastmod(xml) {
  const values = [];
  let at = 0;
  while ((at = xml.indexOf('<lastmod>', at)) >= 0) {
    const start = at + 9, end = xml.indexOf('</lastmod>', start);
    if (end < 0) break;
    const value = validLastmod(xml.slice(start, end).trim());
    if (value) values.push(value);
    at = end + 10;
  }
  return values.sort((a, b) => Date.parse(b) - Date.parse(a))[0] || '';
}
export function renderSitemapIndex(children, read = path => readFileSync(path, 'utf8')) {
  const rows = children.map(path => {
    const lastmod = latestLastmod(read(path));
    return '  <sitemap><loc>' + SITE + '/' + path + '</loc>' + (lastmod ? '<lastmod>' + escapeXml(lastmod) + '</lastmod>' : '') + '</sitemap>';
  }).join(NL);
  return '<?xml version="1.0" encoding="UTF-8"?>' + NL + '<sitemapindex xmlns="' + NS + '">' + NL + rows + NL + '</sitemapindex>' + NL;
}

export function publishSplitSitemaps(root = process.cwd()) {
  const source = resolve(root, 'sitemap.xml');
  if (!existsSync(source)) throw new Error('sitemap.xml is missing; refusing to publish empty split sitemaps.');
  const records = buildSplitSitemaps(readFileSync(source, 'utf8'), {
    exists: path => existsSync(resolve(root, path)),
    read: path => readFileSync(resolve(root, path), 'utf8')
  });
  if (!records.products.length || !records.categories.length || !records.static.length) {
    throw new Error('Refusing to publish an empty product, category or static sitemap.');
  }
  const outputs = {
    'sitemap-products.xml': renderUrlset(records.products),
    'sitemap-categories.xml': renderUrlset(records.categories),
    'sitemap-static.xml': renderUrlset(records.static)
  };
  for (const child of SITEMAP_CHILDREN) {
    if (!Object.hasOwn(outputs, child) && !existsSync(resolve(root, child))) throw new Error('Required sitemap child is missing: ' + child);
  }
  for (const [path, content] of Object.entries(outputs)) writeFileSync(resolve(root, path), content);
  writeFileSync(resolve(root, 'sitemap-index.xml'), renderSitemapIndex(SITEMAP_CHILDREN, path => readFileSync(resolve(root, path), 'utf8')));
  return { products: records.products.length, categories: records.categories.length, static: records.static.length, children: SITEMAP_CHILDREN.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = publishSplitSitemaps();
  console.log('Split sitemaps published: ' + result.products + ' products, ' + result.categories + ' categories, ' + result.static + ' static URLs; index has ' + result.children + ' child sitemaps.');
}
