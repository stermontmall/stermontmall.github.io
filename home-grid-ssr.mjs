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
  out = out.replace(/<p\\b([^>]*\\bid=["']grid-empty["'][^>]*)>/i, (tag, attrs) => {
    let next = attrs;
    if (!/\\bhidden\\b/i.test(next)) next += ' hidden';
    if (/\\baria-hidden\\s*=/.test(next)) next = next.replace(/\\baria-hidden\\s*=\\s*(["'])[^"']*\\1/i, 'aria-hidden="true"');
    else next += ' aria-hidden="true"';
    return '<p' + next + '>';
  });
  out = out.replace(/src=(["'])\\/assets\\/stermont-christmas-2027\\.svg\\1/i, 'src="https://stermontarcade.co.ke/assets/stermont-christmas-2027.svg"');
  return out;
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
