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

function tagValue(block, name) {
  const match = block.match(new RegExp('<' + name + '>([\\s\\S]*?)</' + name + '>','i'));
  return match ? match[1].trim() : '';
}
function attr(tag, name) {
  const match = tag.match(new RegExp('\\\\b' + name + '\\\\s*=\\\\s*["\\\']([^"\\\']*)["\\\']','i'));
  return match ? match[1] : '';
}
function canonicalAndIndexable(html, loc, site) {
  if (!html || /http-equiv\\s*=\\s*["']refresh["']/i.test(html)) return false;
  for (const meta of html.match(/<meta\\b[^>]*>/gi) || []) {
    if (attr(meta, 'name').toLowerCase() === 'robots' && /noindex/i.test(attr(meta, 'content'))) return false;
  }
  for (const link of html.match(/<link\\b[^>]*>/gi) || []) {
    if (!attr(link, 'rel').toLowerCase().split(/\\s+/).includes('canonical')) continue;
    try { return new URL(attr(link, 'href'), site).href === loc; } catch { return false; }
  }
  return false;
}
function fileForUrl(loc) {
  let pathname;
  try { pathname = decodeURIComponent(new URL(loc).pathname); } catch { return ''; }
  if (!pathname.startsWith('/') || pathname.includes('\\\\')) return '';
  if (pathname === '/') return 'index.html';
  if (pathname.endsWith('/')) pathname += 'index.html';
  return pathname.replace(/^\\//, '');
}
function validLastmod(value) {
  return value && !Number.isNaN(Date.parse(value)) ? value : '';
}
function escapeXml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

export function buildSplitSitemaps(xml, options = {}) {
  const site = options.site || SITE;
  const exists = options.exists || existsSync;
  const read = options.read || (path => readFileSync(path, 'utf8'));
  const groups = { products: new Map(), categories: new Map(), static: new Map() };
  const blocks = xml.match(/<url\\b[^>]*>[\\s\\S]*?<\\/url>/gi) || [];
  for (const block of blocks) {
    const raw = tagValue(block, 'loc');
    if (!raw) continue;
    let url;
    try { url = new URL(raw); } catch { continue; }
    if (url.origin !== site || url.search || url.hash || url.username || url.password) continue;
    const loc = url.href;
    const file = fileForUrl(loc);
    if (!file || !exists(file)) continue;
    let html;
    try { html = read(file); } catch { continue; }
    if (!canonicalAndIndexable(html, loc, site)) continue;
    const lastmod = validLastmod(tagValue(block, 'lastmod'));
    const key = loc.startsWith(site + '/p/') ? 'products' : loc.startsWith(site + '/c/') ? 'categories' : 'static';
    const prior = groups[key].get(loc);
    if (!prior || (lastmod && (!prior.lastmod || Date.parse(lastmod) > Date.parse(prior.lastmod)))) groups[key].set(loc, { loc, lastmod });
  }
  const sorted = key => [...groups[key].values()].sort((a, b) => a.loc.localeCompare(b.loc));
  return { products: sorted('products'), categories: sorted('categories'), static: sorted('static') };
}

export function renderUrlset(records) {
  const urls = records.map(({ loc, lastmod }) => `  <url><loc>${escapeXml(loc)}</loc>${lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : ''}</url>`).join('\\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\\n<urlset xmlns="${NS}">\\n${urls}\\n</urlset>\\n`;
}

function latestLastmod(xml) {
  const values = [...xml.matchAll(/<lastmod>([^<]+)<\\/lastmod>/gi)].map(m => validLastmod(m[1].trim())).filter(Boolean);
  return values.sort((a, b) => Date.parse(b) - Date.parse(a))[0] || '';
}

export function renderSitemapIndex(children, read = path => readFileSync(path, 'utf8')) {
  const rows = children.map(path => {
    const lastmod = latestLastmod(read(path));
    return `  <sitemap><loc>${SITE}/${path}</loc>${lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : ''}</sitemap>`;
  }).join('\\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\\n<sitemapindex xmlns="${NS}">\\n${rows}\\n</sitemapindex>\\n`;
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
    if (!existsSync(resolve(root, child)) && !Object.hasOwn(outputs, child)) {
      throw new Error('Required sitemap child is missing: ' + child);
    }
  }
  for (const [path, content] of Object.entries(outputs)) writeFileSync(resolve(root, path), content);
  const index = renderSitemapIndex(SITEMAP_CHILDREN, path => readFileSync(resolve(root, path), 'utf8'));
  writeFileSync(resolve(root, 'sitemap-index.xml'), index);
  return { products: records.products.length, categories: records.categories.length, static: records.static.length, children: SITEMAP_CHILDREN.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = publishSplitSitemaps();
  console.log(`Split sitemaps published: ${result.products} products, ${result.categories} categories, ${result.static} static URLs; index has ${result.children} child sitemaps.`);
}
