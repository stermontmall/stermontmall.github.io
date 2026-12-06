// Deterministic, crawlable homepage product cards generated from Neon at build time.
import { createRequire } from 'node:module';
const crawlProductLink = createRequire(import.meta.url)('./product-links.js').crawlProductLink;
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const canonicalHref = href => {
  const value = String(href || '');
  const canonical = value.match(/^(?:https:\/\/stermontarcade\.co\.ke)?\/p\/([a-z0-9][a-z0-9-]*)\.html$/i);
  if (canonical) return crawlProductLink(canonical[1]);
  const shell = value.match(/^(?:https:\/\/stermontarcade\.co\.ke)?\/\?product=([a-z0-9][a-z0-9-]*)$/i);
  return shell ? crawlProductLink(shell[1]) : '';
};
const cleanCardTitle = value => String(value || '').replace(/^\s*buy\s+/i, '').replace(/\s+/g, ' ').trim();
export function renderHomeGridFallback(products, { limit = 8, eagerFirst = false } = {}) {
  if (!Array.isArray(products) || !Number.isInteger(limit) || limit < 1) return '';
  return products.filter(p => p && p.name && Number(p.stock) > 0 && Number(p.price) > 0 && canonicalHref(p.href))
    .slice(0, limit).map((p, index) => {
      const title = cleanCardTitle(p.name);
      const image = typeof p.image === 'string' && /^https:\/\//i.test(p.image)
        ? `<img src="${esc(p.image)}" alt="${esc(title)}" loading="${eagerFirst && index < 2 ? 'eager' : 'lazy'}" fetchpriority="${eagerFirst && index === 0 ? 'high' : 'auto'}" decoding="async" style="width:100%;height:100%;object-fit:contain;background:#fff">`
        : '<span class="text-sm text-mute">Product details</span>';
      const price = Math.round(Number(p.price)).toLocaleString('en-KE');
      const oldPrice = Number(p.old_price);
      const discount = oldPrice > Number(p.price) ? Math.round((oldPrice - Number(p.price)) / oldPrice * 100) : 0;
      const href = canonicalHref(p.href);
      return `<li class="card ssr-product-card" data-ssr="true"><a data-crawl-link href="${esc(href)}" aria-label="View ${esc(title)}" style="display:block;color:inherit;text-decoration:none">
        <div class="relative aspect-square grid place-items-center" style="background:#fff;overflow:hidden">${image}${discount ? `<span class="absolute top-2 left-2 rounded bg-red-600 px-2 py-1 text-xs font-bold text-white">${discount}% OFF</span>` : ''}</div>
        <div class="p-2"><p class="text-xs leading-4 line-clamp-2 min-h-8">${esc(title)}</p><p class="mt-1"><span class="text-sale font-bold text-sm">KSh ${price}</span>${discount ? ` <s class="text-xs text-gray-500">KSh ${Math.round(oldPrice).toLocaleString('en-KE')}</s>` : ''}</p></div>
      </a></li>`;
    }).join('\n');
}
