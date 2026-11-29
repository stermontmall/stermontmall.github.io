// Stermont Arcade - seo-crawl-links
// Runs after generate-products.mjs. It is imported by seo-related-fill.mjs, so no workflow change is needed.
// Why: every customer-facing product link goes to the shell route (/?product=slug), so the static /p/<slug>.html pages are linked from
// almost nowhere except the sitemap and a spread on the homepage. Google keeps pages it has only seen in a sitemap at
// "Discovered - currently not indexed" (or never finds them). no-static-share-links.test.mjs explicitly allows plain /p/ links inside
// <section class="seo-links">, so each category page gets one such section listing EVERY indexable product in it.
// Customer-facing links stay on the shell route. Pure HTML post-processing, no network. Safe to run twice (MARK).
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const PDIR = 'p', CDIR = 'c', MARK = '<!--stm-crawl-links-->';
const pick = (html, re) => (html.match(re) || [])[1];

if (!existsSync(PDIR) || !existsSync(CDIR)) {
  console.log('crawl-links: no p/ or c/ folder, nothing to do.');
} else {
  const byCat = new Map();
  let products = 0;
  for (const f of readdirSync(PDIR).sort()) {
    if (!f.endsWith('.html')) continue;
    const html = readFileSync(`${PDIR}/${f}`, 'utf8');
    if (!html.includes('<meta name="stm-id"')) continue;                 // redirect stubs have no stm-id
    if (!/<meta name="robots" content="index/i.test(html)) continue;      // only pages Google may index
    const bc = pick(html, /<nav class="bc">([\s\S]*?)<\/nav>/);
    if (!bc) continue;
    const cats = [...bc.matchAll(/<a href="\/c\/([^"\/]+)\.html"/g)].map(m => m[1]);
    const cat = cats[cats.length - 1];                                     // most specific category
    const name = pick(bc, /›\s*([^<›]+?)\s*$/);
    if (!cat || !name) continue;
    if (!byCat.has(cat)) byCat.set(cat, []);
    byCat.get(cat).push({ href: `/p/${f}`, name });
    products++;
  }

  // A category page can be a "Category moved" redirect stub (no <main>); its products would get no link at all. Fall back to the
  // parent category from category-parent-map.json, and name any product that still has no page to carry its link.
  let parentOf = {};
  try { parentOf = JSON.parse(readFileSync('category-parent-map.json', 'utf8')); } catch { /* no map: no fallback */ }
  const usable = c => existsSync(`${CDIR}/${c}.html`) && readFileSync(`${CDIR}/${c}.html`, 'utf8').includes('</main>');
  const target = c => { for (let i = 0, x = c; x && i < 5; i++, x = parentOf[x]) if (usable(x)) return x; return null; };
  const byTarget = new Map();
  let missing = 0;
  const orphans = [];
  for (const [cat, items] of byCat) {
    const t = target(cat);
    if (!t) { if (!existsSync(`${CDIR}/${cat}.html`)) missing++; orphans.push(...items.map(i => `${i.href} (${cat})`)); continue; }
    if (!byTarget.has(t)) byTarget.set(t, []);
    byTarget.get(t).push(...items);
  }

  let changed = 0, already = 0;
  for (const [cat, items] of byTarget) {
    const file = `${CDIR}/${cat}.html`;
    const html = readFileSync(file, 'utf8');
    if (html.includes(MARK)) { already++; continue; }
    const end = html.lastIndexOf('</main>');
    items.sort((a, b) => a.name.localeCompare(b.name));
    const section = `${MARK}<section class="seo-links" aria-label="All products in this category"><h2>All products in this category</h2>` +
      `<ul style="columns:2 260px;padding-left:1.2rem;line-height:1.9">${items.map(i => `<li><a href="${i.href}">${i.name}</a></li>`).join('')}</ul></section>\n`;
    writeFileSync(file, html.slice(0, end) + section + html.slice(end));
    changed++;
  }
  console.log(`crawl-links: added /p/ link lists to ${changed} category page(s); ${already} already had them; ${missing} categories had no c/ page; ${products} indexable product pages found.`);
  if (orphans.length) console.log(`crawl-links: WARNING ${orphans.length} product(s) have no usable category page (or parent) for their link: ${orphans.join(', ')}`);
}
