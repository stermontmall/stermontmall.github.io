// Stermont Arcade - seo-crawl-links
// Runs after generate-products.mjs. It is imported by seo-related-fill.mjs, so no workflow change is needed.
// Why: every customer-facing product link goes to the shell route (/?product=slug), so the static /p/<slug>.html pages are linked from
// almost nowhere except the sitemap and a spread on the homepage. Google keeps pages it has only seen in a sitemap at
// "Discovered - currently not indexed" (or never finds them). no-static-share-links.test.mjs explicitly allows plain /p/ links inside
// <section class="seo-links">, so each category page gets one such section listing EVERY indexable product in it.
// Customer-facing links stay on the shell route. Pure HTML post-processing, no network. Safe to run twice (MARK).
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const PDIR = 'p', CDIR = 'c', MARK = '<!--stm-crawl-links-->';
const PRIORITY_SLUGS = new Set(['romectin-1-8-ec-250ml', 'topcop-50-wp-1kg']);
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
    // Legacy breadcrumbs sometimes wrap the final product crumb in markup; use the generated H1 as fallback.
    const crumbName = pick(bc, /›\s*([^<›]+?)\s*$/);
    const headingName = pick(html, /<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
    const name = String(crumbName || headingName || '').replace(/<[^>]*>/g, '').trim();
    if (!cat || !name) continue;
    if (!byCat.has(cat)) byCat.set(cat, []);
    byCat.get(cat).push({ href: `https://stermontarcade.co.ke/p/${f}`, name });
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
    if (!t) { if (!existsSync(`${CDIR}/${cat}.html`)) missing++; orphans.push(...items.map(i => ({ ...i, category: cat }))); continue; }
    if (!byTarget.has(t)) byTarget.set(t, []);
    byTarget.get(t).push(...items);
  }

  let changed = 0, refreshed = 0;
  for (const [cat, items] of byTarget) {
    const file = `${CDIR}/${cat}.html`;
    const original = readFileSync(file, 'utf8');
    // Rebuild the generated section every run. A marker-only skip leaves stale product links
    // behind when the active catalogue changes but the category template retains its old block.
    const markerAt = original.indexOf(MARK);
    let html = original;
    if (markerAt >= 0) {
      const sectionEnd = html.indexOf('</section>', markerAt);
      if (sectionEnd < 0) throw new Error(`Malformed ${MARK} section in ${file}: missing </section>`);
      // The generated section owns its trailing newline. Remove it with the section so
      // refreshing the block cannot accumulate a leading blank line on subsequent runs.
      let afterSection = sectionEnd + '</section>'.length;
      if (html[afterSection] === '\\n') afterSection++;
      else if (html[afterSection] === '\\r' && html[afterSection + 1] === '\\n') afterSection += 2;
      html = html.slice(0, markerAt) + html.slice(afterSection);
      refreshed++;
    }
    const end = html.lastIndexOf('</main>');
    items.sort((a, b) => {
      const aPriority = PRIORITY_SLUGS.has(a.href.replace(/^https:\/\/stermontarcade\.co\.ke\/p\//, '').replace(/\.html$/, ''));
      const bPriority = PRIORITY_SLUGS.has(b.href.replace(/^https:\/\/stermontarcade\.co\.ke\/p\//, '').replace(/\.html$/, ''));
      return Number(bPriority) - Number(aPriority) || a.name.localeCompare(b.name);
    });
    const section = `${MARK}<section class="seo-links" aria-label="All products in this category"><h2>All products in this category</h2>` +
      `<ul style="columns:2 260px;padding-left:1.2rem;line-height:1.9">${items.map(i => `<li><a href="${i.href}">${i.name}</a></li>`).join('')}</ul></section>\n`;
    const updated = html.slice(0, end) + section + html.slice(end);
    if (updated !== original) { writeFileSync(file, updated); changed++; }
  }
  // Products whose category and every parent are redirect stubs still need a crawlable path.
  // Put those exceptional links inside the homepage's existing SEO-only link section; never change customer-facing links.
  const HOME = 'index.html', HOME_START = '<!--stm-crawl-links-orphans:start-->', HOME_END = '<!--stm-crawl-links-orphans:end-->';
  let homepageLinked = 0;
  if (existsSync(HOME)) {
    const home = readFileSync(HOME, 'utf8');
    if (home.includes('<!-- seo-links:start -->') && home.includes('<!-- seo-links:end -->')) {
      const items = [...orphans].sort((a, b) => a.name.localeCompare(b.name));
      const list = items.length
        ? '<h2>More product pages</h2><ul>' + items.map(i => `<li><a href="${i.href}">${i.name}</a></li>`).join('') + '</ul>'
        : '';
      const block = HOME_START + list + HOME_END;
      const start = home.indexOf(HOME_START), end = home.indexOf(HOME_END);
      let updated = home;
      if (start >= 0 && end > start) updated = home.slice(0, start) + block + home.slice(end + HOME_END.length);
      else {
        const endMarker = home.indexOf('<!-- seo-links:end -->');
        const closeSection = endMarker >= 0 ? home.lastIndexOf('</section>', endMarker) : -1;
        if (closeSection >= 0) updated = home.slice(0, closeSection) + block + '\n' + home.slice(closeSection);
      }
      if (updated !== home) writeFileSync(HOME, updated);
      if (updated.includes(HOME_START) && updated.includes(HOME_END)) homepageLinked = items.length;
    }
  }
  console.log(`crawl-links: refreshed canonical /p/ link lists on ${changed} category page(s) (${refreshed} stale sections replaced); ${missing} categories had no c/ page; ${products} indexable product pages found; ${homepageLinked} otherwise-unassigned product page(s) linked from homepage SEO links.`);
  const stillOrphaned = orphans.length - homepageLinked;
  if (stillOrphaned > 0) console.log(`crawl-links: WARNING ${stillOrphaned} product(s) still have no crawlable category or homepage link: ${orphans.slice(homepageLinked).map(i => i.href + ' (' + i.category + ')').join(', ')}`);
}
