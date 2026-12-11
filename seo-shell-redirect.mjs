// Product and category pages retain their own canonical URLs and server-rendered SEO content.
// The route loader hydrates the real mobile shell in place; it never redirects shoppers to the homepage.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const DIR = process.env.P_DIR || 'p';
export const MARK = '<!--stm-full-shell-route-->';
// Remove every historical route bootstrap that sent /p/ or /c/ visitors to the homepage app.
const LEGACY_ROUTE_RE = /<!--stm-(?:shell|shell-cat|shell-route|early)--><script[\s\S]*?<\/script>/gi;

// A legacy post-processing pass left some generated pages with a complete <head> before <!doctype html>.
// Move that existing head inside <html> without changing its contents, metadata, canonical or body.
export function normalizeDocumentOrder(html) {
  const source = String(html ?? '');
  const match = source.match(/^\uFEFF?\s*(<head\b[^>]*>[\s\S]*?<\/head>)\s*(<!doctype\s+html\s*>)\s*(<html\b[^>]*>)([\s\S]*)$/i);
  if (!match) return source;
  const [, head, doctype, htmlTag, rest] = match;
  return doctype + '\n' + htmlTag + head + rest;
}

function stripRoute(html) {
  if (/http-equiv=["']refresh["']/i.test(html)) return html; // keep intentional extra-pack alias stubs unchanged
  return html.replace(LEGACY_ROUTE_RE, '');
}

const ROUTE_SCRIPT = '<script src="/shell-route-loader.js?v=6" defer></script>';

function addFullShell(html) {
  const ordered = normalizeDocumentOrder(html);
  const clean = stripRoute(ordered);
  if (/http-equiv=["']refresh["']/i.test(clean) || clean.includes(MARK)) return clean;
  if (!/<\/body>/i.test(clean)) return clean;
  return clean.replace(/<\/body>/i, MARK + ROUTE_SCRIPT + '</body>');
}

export function inject(html, _slug) { return addFullShell(html); }
// Category documents already contain complete, crawlable product listings and must remain
// standalone pages. Hydrating them by replacing the body with the homepage shell caused
// deep category links (and legacy-product redirect destinations) to strand visitors on Home.
// Keep the server-rendered category document; only remove obsolete redirect bootstraps.
export function injectCat(html, _slug) { return stripRoute(normalizeDocumentOrder(html)); }

// Root-level entry pages (notably index.html and generated products.html) also pass through
// legacy HTML post-processors. Normalize every root HTML document after generation so
// the homepage and catalogue index obey the same doctype/head order as /p/ and /c/ pages.
export function normalizeRootHtmlDocuments() {
  let changed = 0;
  const ROOT_HTML_OUTPUTS = new Set(['index.html', 'products.html', 'checkout.html', 'fashion.html', 'cars-for-sale.html']);
  for (const file of readdirSync('.').filter(name => ROOT_HTML_OUTPUTS.has(name))) {
    try {
      const before = readFileSync(file, 'utf8');
      const after = normalizeDocumentOrder(before);
      if (after !== before) { writeFileSync(file, after); changed++; }
    } catch (e) { console.log('seo-shell-redirect: skipped root document ' + file + ': ' + e.message); }
  }
  console.log('seo-shell-redirect: normalized document order in ' + changed + ' root HTML pages');
  return changed;
}

function run(dir, fn, label) {
  let n = 0, total = 0, files = [];
  try { files = readdirSync(dir).filter(f => f.endsWith('.html')); }
  catch (e) { console.log('seo-shell-redirect: no ' + dir + '/ folder, skipped'); return; }
  for (const f of files) {
    total++;
    try {
      const path = dir + '/' + f, before = readFileSync(path, 'utf8');
      const slug = f.replace(/\.html$/i, ''), after = fn(before, slug);
      if (after !== before) { writeFileSync(path, after); n++; }
    } catch (e) { console.log('skipped', f, e.message); }
  }
  console.log('seo-shell-redirect: installed in-place full-shell loader on ' + n + ' of ' + total + ' ' + label + ' pages');
}

if (process.argv[1] && process.argv[1].endsWith('seo-shell-redirect.mjs')) {
  run(DIR, inject, 'product');
  run(process.env.C_DIR || 'c', injectCat, 'category');
  normalizeRootHtmlDocuments();
  try { (await import('./seo-shell-chrome.mjs')).runAll(); }
  catch (e) { console.log('seo-shell-chrome skipped:', e.message); }
}
