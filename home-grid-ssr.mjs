// Safe build-time HTML for the homepage's JavaScript-hydrated product grid.
import { createRequire } from 'node:module';
const crawlProductLink = createRequire(import.meta.url)('./product-links.js').crawlProductLink;
// Only explicit positive stock is eligible; the live shell replaces these fallback cards after hydration.
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

const canonicalHref = href => {
  const value = String(href || '');
  const canonical = value.match(/^(?:https:\/\/stermontarcade\.co\.ke)?\/p\/([a-z0-9][a-z0-9-]*)\.html$/i);
  if (canonical) return crawlProductLink(canonical[1]);
  const shell = value.match(/^(?:https:\/\/stermontarcade\.co\.ke)?\/\?product=([a-z0-9][a-z0-9-]*)$/i);
  return shell ? crawlProductLink(shell[1]) : '';
};


/**
 * Normalise the initial homepage shell before SSR card generation.
 * The empty-filter message is hidden until a user actively searches; the
 * seasonal hero is pinned to the canonical host to avoid host-relative leaks.
 */
export function normalizeHomepageCwvMarkup(html) {
  let out = String(html || '');
  out = out.replace(/<p\b([^>]*\bid=["']grid-empty["'][^>]*)>/i, (tag, attrs) => {
    let next = attrs;
    if (!/\bhidden\b/i.test(next)) next += ' hidden';
    if (/\baria-hidden\s*=/.test(next)) next = next.replace(/\baria-hidden\s*=\s*(["'])[^"']*\1/i, 'aria-hidden="true"');
    else next += ' aria-hidden="true"';
    return '<p' + next + '>';
  });
  out = out.replace('src="/assets/stermont-christmas-2027.svg"', 'src="https://stermontarcade.co.ke/assets/stermont-christmas-2027.svg"');
  out = out.replace(/<div id="(qb-sizes|pp-sizes)" style="display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\);gap:8px">/g, '<div id="$1" class="pack-selector-grid">');
  if (!out.includes('id="stm-pack-selector-responsive"')) {
    const style = '<style id="stm-pack-selector-responsive">.pack-selector-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.pack-selected-badge{display:inline-block;margin-top:3px;padding:2px 6px;border-radius:999px;background:#ede9fe;color:#5b21b6;font-size:10px;font-weight:700}@media(max-width:359px){.pack-selector-grid{grid-template-columns:minmax(0,1fr)}}@media(min-width:768px){.pack-selector-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}</style>';
    out = out.replace('</head>', style + '</head>');
  }
  return out;
}

const HOMEPAGE_PRIORITY_CATEGORIES = new Set([
  'pest-control-fumigation', 'crop-insecticides', 'sprayers-equipment',
  'poultry-dairy-equipment', 'farm-garden-tools', 'veterinary-drugs',
  'animal-feeds', 'fertilizers', 'bird-control', 'termite-control',
  'bed-bug-killers', 'cockroach-ant-killers', 'rodent-control',
  'mosquito-fly-control', 'fungicides', 'herbicides', 'seeds'
]);

/** Rank available products so the homepage leads with pest-control and agrovet stock. */
export function rankHomepageProducts(products) {
  if (!Array.isArray(products)) return [];
  return products.filter(p => p && p.name && Number(p.stock) > 0 && Number(p.price) > 0 &&
    Array.isArray(p.images) && p.images.some(u => typeof u === 'string' && /^https:\/\//i.test(u)))
    .slice().sort((a, b) => {
      const topical = p => HOMEPAGE_PRIORITY_CATEGORIES.has(String(p.categories?.slug || '').toLowerCase()) ? 1 : 0;
      return topical(b) - topical(a) ||
        Number(b.priority_score || 0) - Number(a.priority_score || 0) ||
        Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
        (Date.parse(b.updated_at) || 0) - (Date.parse(a.updated_at) || 0) ||
        String(a.name).localeCompare(String(b.name));
    });
}

export function renderHomeGridFallback(products, { limit = 8 } = {}) {
  if (!Array.isArray(products) || !Number.isInteger(limit) || limit < 1) return '';
  return products
    .filter(p => p && p.name && Number(p.stock) > 0 && Number(p.price) > 0 && canonicalHref(p.href))
    .slice(0, limit)
    .map(p => {
      const image = typeof p.image === 'string' && /^https:\/\//i.test(p.image)
        ? `<img src="${esc(p.image)}" alt="${esc(p.name)}" width="320" height="320" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:contain;background:#fff">`
        : '<span class="text-sm text-mute">Product details</span>';
      const price = Math.round(Number(p.price)).toLocaleString('en-KE');
      const href = canonicalHref(p.href);
      return `<li class="card ssr-product-card" data-ssr="true"><a data-crawl-link href="${esc(href)}" aria-label="View ${esc(p.name)}" style="display:block;color:inherit;text-decoration:none">
        <div class="relative aspect-square grid place-items-center" style="background:#fff;overflow:hidden">${image}</div>
        <div class="p-2"><p class="text-xs leading-4 line-clamp-2 min-h-8">${esc(p.name)}</p><p class="mt-1"><span class="text-sale font-bold text-sm">KSh ${price}</span></p></div>
      </a></li>`;
    }).join('\n');
}
