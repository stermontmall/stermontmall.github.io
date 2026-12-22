/* Stermont Arcade mobile shell prototype.
   Vanilla JS, no framework. Data is live: products + categories come from live database (section 1).
   Sections: 1 data (live database)  2 store + badges  3 history-backed overlays  4 tabs  5 header scroll
             6 grid + skeletons  7 categories  8 filters  9 quick buy  10 cart  11 wiring */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
// Defer product-card image requests until they are close to the viewport.
// Native loading="lazy" can fetch images far below the fold on mobile; this observer
// keeps the initial homepage/category transfer smaller while preserving real photos.
const productImageObserver = typeof IntersectionObserver === 'function'
  ? new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const img = entry.target;
      if (img.dataset.src) { img.src = img.dataset.src; delete img.dataset.src; }
      productImageObserver.unobserve(img);
    }), { rootMargin: '160px 0px' })
  : null;
const watchProductImages = root => {
  const imgs = [...(root.matches?.('img[data-src]') ? [root] : []), ...(root.querySelectorAll ? root.querySelectorAll('img[data-src]') : [])];
  imgs.forEach(img => {
    if (productImageObserver) productImageObserver.observe(img);
    else { img.src = img.dataset.src; delete img.dataset.src; }
  });
};
if (typeof MutationObserver === 'function' && document.documentElement) {
  const productImageDomObserver = new MutationObserver(records => records.forEach(record => {
    record.addedNodes.forEach(node => {
      if (node.nodeType === 1) {
        if (node.matches?.('img[data-src]') && productImageObserver) productImageObserver.observe(node);
        watchProductImages(node);
      }
    });
  }));
  productImageDomObserver.observe(document.documentElement, { childList: true, subtree: true });
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n).toLocaleString('en-KE');
const ls = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('shell.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('shell.' + k, JSON.stringify(v)); } catch {} }
};

/* ---------- 1. Data: Supabase primary, Aiven read-only fallback ----------
   The published same-origin catalogue snapshot is used first by loadCatalog().
   If a live API read is needed, Supabase is the only primary database and the
   read-only Aiven gateway is used only for genuine availability failures. */
const STOREFRONT_REQUEST_TIMEOUT_MS = 6000;
async function fetchWithTimeout(url, options = {}, label = 'storefront request') {
  const controller = new AbortController();
  let timeoutId;
  const timeout = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      controller.abort();
      const error = new Error(label + ' timed out after ' + STOREFRONT_REQUEST_TIMEOUT_MS + 'ms');
      error.availabilityFailure = true;
      reject(error);
    }, STOREFRONT_REQUEST_TIMEOUT_MS);
  });
  try {
    return await Promise.race([
      fetch(url, { ...options, signal: controller.signal }),
      timeout
    ]);
  } catch (error) {
    if (error?.name === 'AbortError' || error instanceof TypeError) error.availabilityFailure = true;
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}
function providerUnavailable(error) {
  const status = Number(error && error.status);
  const sqlState = String(error && error.code || '');
  return [402, 408, 429, 502, 503, 504].includes(status) ||
    !!(error && error.availabilityFailure === true) ||
    sqlState.startsWith('08') ||
    ['53100', '53300', '53400', '57P01', '57P02', '57P03'].includes(sqlState);
}
async function httpFailure(response, source) {
  const payload = await response.clone().json().catch(() => ({}));
  const error = new Error(payload.message || payload.msg || source + ' HTTP ' + response.status);
  error.status = response.status;
  if (/^[0-9A-Z]{5}$/.test(String(payload.code || ''))) error.code = payload.code;
  return error;
}
const SUPABASE_REST = 'https://wuuufrmsngawrmgxzlfm.supabase.co/rest/v1/';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind1dXVmcm1zbmdhd3JtZ3h6bGZtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyMTQzODksImV4cCI6MjExMjc5MDM4OX0.XSOXP-fQIYP1SmM8ResJrP_tOgrfcZbd0xB76c93vu8';
const AIVEN_READ_GATEWAY = 'https://stermont-aiven-read-gateway.stermontarcade.workers.dev/rest/v1/';
async function aivenStorefrontFetch(path) {
  return fetchWithTimeout(AIVEN_READ_GATEWAY + String(path), {}, 'Aiven read-only replica');
}
async function supabaseStorefrontFetch(path) {
  return fetchWithTimeout(SUPABASE_REST + String(path), {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: 'Bearer ' + SUPABASE_ANON_KEY
    }
  }, 'Supabase primary Data API');
}
async function storefrontFetch(path) {
  try {
    const response = await supabaseStorefrontFetch(path);
    if (!response.ok) throw await httpFailure(response, 'Supabase');
    window.STM_DATA_SOURCE = 'supabase';
    return response;
  } catch (supabaseError) {
    if (!providerUnavailable(supabaseError)) throw supabaseError;
    console.warn('Supabase primary unavailable; trying read-only Aiven replica:', supabaseError);
    window.STM_SUPABASE_ERROR = String(supabaseError && supabaseError.message || supabaseError);
    const response = await aivenStorefrontFetch(path);
    if (!response.ok) throw new Error('Aiven HTTP ' + response.status);
    window.STM_DATA_SOURCE = 'aiven';
    return response;
  }
}
async function requestJson(fetcher, path, source) {
  const response = await fetcher(path);
  if (!response.ok) {
    const error = new Error(source + ' HTTP ' + response.status + ' for ' + path);
    error.status = response.status;
    throw error;
  }
  const data = await response.json();
  if (Array.isArray(data) && data.length === 0) throw new Error(source + ' returned no rows for ' + path);
  return data;
}
const api = async path => requestJson(storefrontFetch, path, 'Storefront');
const CAT_Q = 'categories?select=id,name,slug,parent_id,sort_order,is_promo&active=eq.true&order=sort_order.asc,name.asc';
const byOrder = (a, b) => (a.sort_order - b.sort_order) || String(a.name).localeCompare(String(b.name));
// Columns the product-link fast path (quickDeepLink, section 9b) reads from public.products. They match what buildCatalog needs; `cost` is never read.
// The catalogue RPC returns images[1] as cover_image, so the fast path asks for `images` and withCover() takes the first photo from it.
const PRODUCT_COLS = 'id,slug,name,category_id,price,old_price,stock,featured,images,unit,variant_group,variant_label';
const withCover = r => ({ ...r, cover_image: Array.isArray(r.images) && r.images.length ? r.images[0] : r.cover_image });
// PostgREST caps a response at 1,000 rows. Page the public catalogue RPC so new listings
// remain visible after the shop grows beyond that cap.
async function apiAllFrom(fetcher, path, pageSize, source) {
  const all = [];
  for (let offset = 0; ; offset += pageSize) {
    const response = await fetcher(path + (path.includes('?') ? '&' : '?') + 'limit=' + pageSize + '&offset=' + offset);
    if (!response.ok) throw await httpFailure(response, source + ' catalogue page ' + (offset / pageSize + 1));
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error(source + ' returned an invalid catalogue page');
    all.push(...batch);
    if (batch.length < pageSize) break;
  }
  if (!all.length) throw new Error(source + ' returned an empty catalogue');
  return all;
}
async function apiAll(path, pageSize = 1000) {
  try {
    const rows = await apiAllFrom(supabaseStorefrontFetch, path, pageSize, 'Supabase');
    window.STM_DATA_SOURCE = 'supabase';
    return rows;
  } catch (supabaseError) {
    if (!providerUnavailable(supabaseError)) throw supabaseError;
    console.warn('Supabase catalogue unavailable; trying read-only Aiven replica:', supabaseError);
    window.STM_SUPABASE_ERROR = String(supabaseError && supabaseError.message || supabaseError);
    const rows = await apiAllFrom(aivenStorefrontFetch, path, pageSize, 'Aiven read-only replica');
    window.STM_DATA_SOURCE = 'aiven';
    return rows;
  }
}


// Columns the product-link fast path (quickDeepLink, section 9b) reads from public.products. They match what buildCatalog needs; `cost` is never read.
// The catalogue RPC returns images[1] as cover_image, so the fast path asks for `images` and withCover() takes the first photo from it.
const ICONS = { 'pest-control-fumigation': '🪳', agrovet: '🌱', 'phones-accessories': '📱', 'tv-audio-video': '📺', appliances: '🍳', 'home-kitchen': '🏠',
  fashion: '👗', shoes: '👟', bags: '👜', 'watches-jewellery': '⌚', 'computers-accessories': '💻', 'health-beauty': '💄', automotive: '🚗', 'stermont-cars-for-sale': '🚗', 'baby-products': '🧸', others: '🛍️' };
const BGS = ['#ede9fe', '#fce7f3', '#dcfce7', '#fef3c7', '#e0f2fe', '#ffe4e6', '#f1f5f9'];
const hashStr = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
let CATS = [];      // [{id: top-level slug, name, icon, subs: [sub-category names]}], built from the live data
let CATROWS = [];   // every category row (top-level and sub), to resolve a /?cat=<slug> address
let PRODUCTS = [];  // one entry per product (pack sizes folded in)

function buildCatalog(rows, cats, names) {
  const byId = new Map(cats.map(c => [c.id, c]));
  const topOf = c => (c && c.parent_id && byId.get(c.parent_id)) || c;
  const nonProductGroups = new Set(['baby diapers', 'baby wipes', 'sanitary pads', 'storm-flocoumafen', 'zincbomate', 'navigator-100sc', 'flower-mossi-chips-30g', 'kitchen-garden-shade-netting-v8-20261209']);
  const packLabel = r => {
    const explicit = String(r.variant_label || '').trim();
    if (explicit && explicit.toLowerCase() !== 'standard') return explicit;
    const unit = String(r.unit || '').trim();
    if (unit && unit.toLowerCase() !== 'standard') return unit;
    // Some legacy rows have the size only in the product slug (for example, a
    // slug ending in "-20-g") rather than in name, unit, or variant_label.
    const packPattern = /(\d+(?:\.\d+)?[\s_-]*(?:millilitres?|milliliters?|ml|litres?|liters?|ltr|l|kilograms?|kg|grams?|g|pieces?|pcs?))\b/i;
    const sources = [(names && names[r.id]) || r.name || '', r.slug || ''];
    for (const source of sources) {
      const match = String(source).match(packPattern);
      if (match) return match[1].replace(/[\s_-]+/g, ' ').trim();
    }
    return '';
  };
  const packSizeKey = label => {
    const match = String(label || '').match(/(\d+(?:\.\d+)?)\s*(ml|millilitres?|milliliters?|l|litres?|liters?|ltr|g|grams?|kg|kilograms?|pcs?|pieces?)\b/i);
    if (!match) return { kind: '', value: Number.POSITIVE_INFINITY };
    const amount = Number(match[1]), unit = match[2].toLowerCase();
    if (unit === 'l' || unit === 'ltr' || unit.startsWith('litre') || unit.startsWith('liter')) return { kind: 'volume', value: amount * 1000 };
    if (unit === 'kg' || unit.startsWith('kilogram')) return { kind: 'mass', value: amount * 1000 };
    if (unit === 'g' || unit.startsWith('gram')) return { kind: 'mass', value: amount };
    if (unit === 'ml' || unit.startsWith('millilitre') || unit.startsWith('milliliter')) return { kind: 'volume', value: amount };
    return { kind: 'count', value: amount };
  };
  const packIdentity = label => {
    const size = packSizeKey(label);
    return size.kind && Number.isFinite(size.value)
      ? size.kind + ':' + size.value
      : String(label || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  };
  // Group pack rows by their explicit variant_group first. Older listings may have
  // separate database rows without variant_group; safely fold those together when
  // their normalized product names match after removing pack-size text.
  const packNameKey = r => {
    const displayName = String((names && names[r.id]) || r.name || '');
    return displayName.toLowerCase()
      .replace(/^\s*buy\s+/, '')
      .replace(/\b\d+(?:\.\d+)?\s*(?:millilitres?|milliliters?|ml|litres?|liters?|ltr|l|kilograms?|kg|grams?|g|pieces?|pcs?)\b/gi, ' ')
      .replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  };
  const candidateKey = r => {
    const variant = String(r.variant_group || '').trim();
    // Known ambiguous or duplicate families must never fall through to name-based grouping.
    if (variant && nonProductGroups.has(variant.toLowerCase())) return '';
    if (variant) return variant;
    const label = packLabel(r) || (String((names && names[r.id]) || r.name || '').match(/\b\d+(?:\.\d+)?\s*(?:millilitres?|milliliters?|ml|litres?|liters?|ltr|l|kilograms?|kg|grams?|g|pieces?|pcs?)\b/i) || [])[0] || '';
    const name = packNameKey(r);
    return label && name ? 'name:' + String(r.category_id) + ':' + name : '';
  };
  const candidates = new Map();
  rows.forEach(r => {
    const key = candidateKey(r);
    if (!key) return;
    if (!candidates.has(key)) candidates.set(key, []);
    candidates.get(key).push(r);
  });
  const safeGroups = new Set();
  for (const [group, members] of candidates) {
    // Sold-out duplicate rows must not block a valid pack family. Only rows that
    // can appear in the storefront are relevant to pack-label completeness and uniqueness.
    const eligible = members.filter(r => Number(r.stock) > 0 || byId.get(r.category_id)?.slug === 'stermont-cars-for-sale');
    if (eligible.length < 2) continue;
    const labels = eligible.map(packLabel);
    if (labels.some(label => !label)) continue;
    const identities = labels.map(packIdentity);
    if (new Set(identities).size === identities.length) safeGroups.add(group);
  }
  const groups = new Map();
  rows.forEach(r => {
    const key = candidateKey(r);
    const k = key && safeGroups.has(key) ? key : r.id;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  });
  const out = [];
  groups.forEach((rs, key) => {
    // Vehicle listings are enquiry/sourcing adverts: keep them visible in the Cars category even when stock is 0.
    // Zero stock remains excluded everywhere else so ordinary sold-out products stay hidden.
    const live = rs.filter(r => Number(r.stock) > 0 || byId.get(r.category_id)?.slug === 'stermont-cars-for-sale');
    if (!live.length) return;
    const sizes = live.map(r => ({ rowId: r.id, slug: r.slug, label: packLabel(r) || 'Single item', price: Number(r.price), old: Number(r.old_price) > Number(r.price) ? Number(r.old_price) : 0 }))
      .sort((a, b) => {
        const x = packSizeKey(a.label), y = packSizeKey(b.label);
        return x.kind && x.kind === y.kind && Number.isFinite(x.value) && Number.isFinite(y.value) && x.value !== y.value
          ? x.value - y.value : a.price - b.price;
      });
    const rep = live[0], c = byId.get(rep.category_id), top = topOf(c); if (!c || !top) return;
    const photos = [...new Set(live.map(r => r.cover_image).filter(u => typeof u === 'string' && u.trim()))];
    const low = sizes[0], img = photos[0] || '';
    out.push({
      id: key, slug: key === 'shenke-electric-mosquito-mats-v8-20261211' ? 'shenke-electric-mosquito-mats' : rep.slug, cat: top.slug, catName: top.name, sub: c.parent_id ? c.name : '', name: (names && names[rep.id]) || rep.name,
      img, photos, emoji: ICONS[top.slug] || '🛍️', bg: BGS[hashStr(key) % BGS.length],
      price: low.price, old: low.old, sizes, featured: !!rep.featured, rating: 0, reviews: 0
    });
  });
  PRODUCTS = out; CATROWS = cats;
  const have = new Set(out.map(p => p.cat)), subHave = new Set(out.filter(p => p.sub).map(p => p.cat + '|' + p.sub));
  CATS = cats.filter(c => !c.parent_id && !c.is_promo && have.has(c.slug)).sort(byOrder)
    .map(c => ({ id: c.slug, name: c.name, icon: ICONS[c.slug] || '🛍️',
      subs: cats.filter(s => s.parent_id === c.id && subHave.has(c.slug + '|' + s.name)).sort(byOrder).map(s => s.name) }));
}

let catalogP = null;
let fullCatalog = false;   // true once the WHOLE catalog is in PRODUCTS (the product link fast path in section 9b must never overwrite it)
function loadCatalog() {
  if (!catalogP) {
    const names = fetchWithTimeout('/product-names.json', { cache: 'no-cache' }, 'product names').then(r => (r.ok ? r.json() : {})).catch(() => ({}));
    // The published same-origin snapshot is the normal public catalogue source. This avoids making
    // every shop visit download all product rows from live database (or Supabase during failover).
    // live database remains the recovery source only when the static snapshot is missing or invalid.
    const snap = () => fetchWithTimeout('/catalog-snapshot.json', { cache: 'no-cache' }, 'catalogue snapshot')
      .then(r => { if (!r.ok) throw new Error('snapshot HTTP ' + r.status); return r.json(); })
      .then(d => {
        if (!d || !Array.isArray(d.products) || d.products.length < 500 ||
            !Array.isArray(d.categories) || d.categories.length < 20) {
          throw new Error('catalogue snapshot is incomplete; refusing to use it');
        }
        window.STM_DATA_SOURCE = 'snapshot';
        return [d.products.map(withCover), d.categories];
      });
    const live = () => Promise.all([
      apiAll('storefront_products?select=' + PRODUCT_COLS + '&order=id.asc').then(r => r.map(withCover)),
      api(CAT_Q)
    ]);
    catalogP = snap().catch(snapshotError => {
      console.warn('Static catalogue snapshot unavailable; falling back to live database:', snapshotError);
      window.STM_SNAPSHOT_ERROR = String(snapshotError && snapshotError.message || snapshotError);
      return live();
    }).then(async ([rows, cats]) => {
      if (!Array.isArray(rows) || !rows.length || !Array.isArray(cats) || !cats.length) {
        throw new Error('Catalogue provider returned an incomplete product/category set');
      }
      buildCatalog(rows, cats, await names);
      if (!PRODUCTS.length) throw new Error('Catalogue provider returned no usable products');
      fullCatalog = true;
    }).catch(e => { catalogP = null; throw e; });  // a failed load can be retried
  }
  return catalogP;
}
const discOf = p => p.old ? Math.round((1 - p.price / p.old) * 100) : 0;
const sizeOf = (p, label) => p.sizes.find(s => s.label === label) || p.sizes[0];
/* Product images never fall back to emoji. If a lead photo fails, try the next genuine gallery photo before showing a neutral unavailable-photo label. */
const thumb = (p, eager = false, fullPhoto = false) => {
  const productName = String((p && (p.name || p.title)) || 'Stermont Arcade product').trim() || 'Stermont Arcade product';
  const photos = [...new Set([p.img, ...(Array.isArray(p.photos) ? p.photos : [])].filter(u => typeof u === 'string' && u.trim()))];
  if (!photos.length) return '<span class="photo-unavailable" role="img" aria-label="Product photo unavailable" style="display:grid;place-items:center;width:100%;height:100%;padding:8px;color:#64748b;background:#f8fafc;font:12px/1.4 system-ui;text-align:center">Photo unavailable</span>';
  // Use a real src on every product image. The old data-src + custom IntersectionObserver path
  // could leave cards blank on some mobile-shell render/restore paths; native lazy loading is enough.
  const original = photos[0];
  const delivered = window.STM_IMAGE_URL ? window.STM_IMAGE_URL(original, 480) : original;
  const source = eager ? `src="${esc(delivered)}" fetchpriority="high" loading="eager"` : `src="${esc(delivered)}" loading="lazy"`;
  const imageStyle = fullPhoto ? "display:block;width:auto;height:auto;max-width:100%;max-height:60dvh;object-fit:contain;object-position:center;background:#fff;margin:auto" : "display:block;width:100%;height:100%;object-fit:contain;object-position:center;background:#fff";
  return `<img ${source} alt="${esc(productName)} product photo" width="320" height="320" decoding="async" data-imagekit-original="${esc(original)}" data-fallbacks="${esc(JSON.stringify(photos.slice(1)))}" style="${imageStyle}">`;
};

/* Resolves {items, hasMore}; rejects when live database cannot be reached (the grid shows a retry link). */
// Keep the first mobile product batch small; infinite scroll fetches more only as the shopper approaches the list end.
async function fetchProducts({ cat = 'all', sub = '', q = '', sort = 'rec', min = 0, max = 0, disc = false, page = 1, size = 8 }) {
  await loadCatalog();
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const r = PRODUCTS.filter(p => (cat === 'all' || p.cat === cat) && (!sub || p.sub === sub) && (!min || p.price >= min) && (!max || p.price <= max) && (!disc || discOf(p) > 0) &&
    (!words.length || words.every(w => (p.name + ' ' + p.catName + ' ' + p.sub).toLowerCase().includes(w))));
  if (sort === 'low') r.sort((a, b) => a.price - b.price);
  else if (sort === 'high') r.sort((a, b) => b.price - a.price);
  else if (sort === 'disc') r.sort((a, b) => discOf(b) - discOf(a));
  else {
    // Search relevance must outrank merchandising order: "belt" should show "Belt 480 SC" before
    // "Grinbelt Vermin Powder", which only contains the query as an incidental substring.
    const relevance = p => {
      if (!words.length) return 0;
      const name = String(p.name || '').toLowerCase().trim();
      const phrase = words.join(' ');
      if (name === phrase) return 0;
      if (name.startsWith(phrase + ' ') || name.startsWith(phrase)) return 1;
      const tokens = name.split(/[^a-z0-9]+/).filter(Boolean);
      if (words.every(w => tokens.some(t => t.startsWith(w)))) return 2;
      return 3;
    };
    // Stable homepage recommendation order: owner-priority departments first, with featured listings first inside each department.
    // This is a merchandising order, not a claim about verified sales volume.
    const priority = { 'pest-control-fumigation': 0, agrovet: 1, appliances: 2, 'home-kitchen': 2, 'phones-accessories': 3, 'tv-audio-video': 3 };
    r.sort((a, b) => (words.length ? relevance(a) - relevance(b) : 0) || (priority[a.cat] ?? 99) - (priority[b.cat] ?? 99) || b.featured - a.featured);
  }
  return { items: r.slice((page - 1) * size, page * size), hasMore: r.length > page * size };
}

/* The category the customer picked (and its sub-category) survives a reload: it is kept for this tab in sessionStorage, like the active tab. Read here, before
   the store below saves its default state, and applied in section 11 once nothing deeper (product / category / search / cart link) was asked for in the address. */
const SAVED_CAT = (() => { try { const c = JSON.parse(sessionStorage.getItem('shell.activeCat') || 'null'); return c && typeof c.chip === 'string' && c.chip !== 'all' ? { chip: c.chip, sub: typeof c.sub === 'string' ? c.sub : '' } : null; } catch { return null; } })();

/* ---------- 2. Store + live badges ---------- */
const store = (() => {
  let s = { tab: 'home', cart: ls.get('cart', []).filter(i => i.rowId), dealsNew: 0, chip: 'all', sub: '', q: '', filters: { sort: 'rec', min: 0, max: 0, disc: false } };   // dealsNew stays 0 (badge hidden) until the catalog is loaded, see syncDealsBadge
  const subs = new Set();
  return {
    get: () => s,
    set(patch) { const prev = s; s = { ...s, ...patch }; subs.forEach(f => f(s, prev)); },
    subscribe(f) { subs.add(f); f(s, s); }
  };
})();
const cartCount = s => s.cart.reduce((n, i) => n + i.qty, 0);
const cartTotal = s => s.cart.reduce((n, i) => n + i.qty * i.price, 0);

/* Deals badge = discounted products that are new since the last visit to the Deals tab.
   "Discounted" is the same rule as the Deals tab (discOf > 0, lowest size). `shell.dealsSeen` holds the count seen at the last visit. */
let dealsCount = 0;
function syncDealsBadge() {
  dealsCount = PRODUCTS.filter(p => discOf(p) > 0).length;
  const onDeals = store.get().tab === 'deals';
  if (onDeals) ls.set('dealsSeen', dealsCount);
  store.set({ dealsNew: onDeals ? 0 : Math.max(0, dealsCount - ls.get('dealsSeen', 0)) });
}

function setBadge(name, n, prev) {
  $$(`[data-badge="${name}"]`).forEach(el => {
    el.textContent = n > 99 ? '99+' : n;
    el.hidden = n <= 0;
    if (n > prev) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  });
}
store.subscribe((s, prev) => {
  setBadge('cart', cartCount(s), cartCount(prev));
  setBadge('deals', s.dealsNew, prev.dealsNew);
  ls.set('cart', s.cart);
  if (s !== prev) { try { sessionStorage.setItem('shell.activeCat', JSON.stringify({ chip: s.chip, sub: s.sub })); } catch {} }   // keeps the chosen category across a reload
});

/* ---------- 3. Overlays wired to browser history ----------
   Opening pushes a history entry holding the overlay stack; the device Back button (popstate)
   pops it and closes the overlay instead of leaving the page. UI close buttons call history.back()
   so the history stays in sync. Reload or forward into a stale entry never reopens a sheet. */
const OVERLAYS = ['drawer-categories', 'sheet-filters', 'sheet-quickbuy', 'page-product'];
let stack = [];
let afterClose = null;
let opener = null;
const scrim = $('#scrim');

function syncOverlays() {
  OVERLAYS.forEach(id => {
    const el = $('#' + id), on = stack.includes(id);
    el.classList.toggle('open', on);
    el.setAttribute('aria-hidden', String(!on));
    if (on) el.inert = false; else el.inert = true;
  });
  scrim.classList.toggle('open', stack.length > 0);
  document.body.classList.toggle('no-scroll', stack.length > 0);
}
/* A product has its own address: /?product=<slug of the chosen size>. The shell is one page, so without this the address bar stayed on the bare
   domain and a product could not be copied, shared or reopened. The base entry under it stays "/", so Back returns to the list. */
const BASE_TITLE = document.title;
const PRODUCT_OVERLAYS = ['sheet-quickbuy', 'page-product'];
/* Customer-facing product routes use /?product=<slug>. The separate /p/<slug>.html document
   remains the static, self-canonical SEO page for Google. If a shopper arrived directly on
   that SEO document, keep its path while the shell opens; all product-card, share and query
   deep links stay on the mobile-shell query route. */
const productUrl = () => {
  if (!qb.p) return undefined;
  if (PRODUCT_PATH) return location.pathname + location.hash;
  const selected = deepOpen && PRODUCT_ROUTE_SLUG
    ? PRODUCT_ROUTE_SLUG
    : (sizeOf(qb.p, qb.size).slug || qb.p.slug);
  return '/?product=' + encodeURIComponent(selected) + location.hash;
};
const productCanonicalUrl = () => {
  if (!qb.p) return '/';
  if (qb.p.id === 'shenke-electric-mosquito-mats-v8-20261211') return '/p/shenke-electric-mosquito-mats.html';
  const slug = deepOpen && PRODUCT_ROUTE_SLUG
    ? PRODUCT_ROUTE_SLUG
    : (sizeOf(qb.p, qb.size).slug || qb.p.slug);
  return '/p/' + encodeURIComponent(slug) + '.html';
}
/* A category has its own address too (owner 2026-11-09: "when I tap on categories, make a direct link"): /c/<slug>.html, the clean address of the generated category page
   (a sub-category uses its own slug). A copied or shared link previews as that category, and a phone that opens it goes straight back into the same category in the shell
   (the inline script of seo-shell-chrome.mjs sends /c/<slug>.html to /?cat=<slug>, handled by openCatLink in section 9b). The address only changes in place (replaceState):
   no history entry is added, so Back behaves exactly as before. It is "/" again on "For you", on search results and on every other tab.
   To undo: make catUrl return '/' and remove the #cat-share button from index.html. */
const catSlugOf = (chip, sub) => {   // slug of the open category or sub-category; '' for "For you"
  if (!chip || chip === 'all') return '';
  if (sub) { const top = CATROWS.find(x => !x.parent_id && x.slug === chip), s = top && CATROWS.find(x => x.parent_id === top.id && x.name === sub); if (s) return s.slug; }
  return chip;
};
const catUrl = () => { const s = store.get(), z = s.tab === 'home' && !s.q ? catSlugOf(s.chip, s.sub) : ''; if (!z || !/^[A-Za-z0-9._~-]+$/.test(z)) return '/'; return s.sub ? '/?cat=' + encodeURIComponent(z) : '/c/' + z + '.html'; };
const catTitle = () => { const s = store.get(), z = catUrl() !== '/' ? (s.sub || (CATS.find(c => c.id === s.chip) || {}).name) : ''; return z ? z + ' | Stermont Arcade' : BASE_TITLE; };
function syncProductMeta() {   // tab title + address follow the open product (and the chosen size), else the open category; both return to normal when nothing is open
  const open = qb.p && stack.some(id => PRODUCT_OVERLAYS.includes(id));
  // A customer-facing deep-linked product owns its query URL only while its overlay is open.
  // After closing it, clear the stale product query so refreshing Home stays on Home.
  // Direct /p/<slug>.html SEO routes remain unchanged and still reopen their product on refresh.
  if (!open && deepOpen && !PRODUCT_PATH && location.pathname === '/') {
    const params = new URLSearchParams(location.search);
    params.delete('product'); params.delete('item');
    const rest = params.toString();
    history.replaceState(history.state, '', '/' + (rest ? '?' + rest : '') + location.hash);
    deepOpen = false;
  }
  const cu = catUrl(), share = $('#cat-share');
  if (share) share.style.display = cu === '/' ? 'none' : '';   // the share-link button next to the grid title only shows inside a category
  document.title = open ? qb.p.name + ' | Stermont Arcade' : catTitle();
  if (open) { const u = productUrl(); if (u && location.pathname + location.search + location.hash !== u) history.replaceState(history.state, '', u); }
  else if (cu !== '/') { if (location.pathname + location.search + location.hash !== cu) history.replaceState(history.state, '', cu); }
  else if (/^\/c\/[^/]+\.html$/.test(location.pathname)) history.replaceState(history.state, '', '/');   // only an address this code set is reset: other parameters (campaign tags) stay
  else if (location.pathname === '/' && new URLSearchParams(location.search).has('cat')) {
    const params = new URLSearchParams(location.search); params.delete('cat');
    const rest = params.toString();
    history.replaceState(history.state, '', '/' + (rest ? '?' + rest : '') + location.hash);
  }
  // The browser route is customer-friendly (?product=); canonical and og:url remain on the static /p/ SEO document.
  const canonicalPath = open ? productCanonicalUrl()
    : (/^\/p\/[^/]+\.html$/i.test(location.pathname) || /^\/c\/[^/]+\.html$/i.test(location.pathname)) ? location.pathname
    : cu !== '/' ? cu : '/';
  const canonicalUrl = new URL(canonicalPath || '/', location.origin).href;
  const canonicalLink = document.querySelector('link[rel="canonical"]');
  const ogUrl = document.querySelector('meta[property="og:url"]');
  if (canonicalLink && canonicalLink.href !== canonicalUrl) canonicalLink.href = canonicalUrl;
  if (ogUrl && ogUrl.content !== canonicalUrl) ogUrl.content = canonicalUrl;
}
function openOverlay(id) {
  if (stack.includes(id)) return;
  stack.push(id);
  history.pushState({ tab: store.get().tab, stack: [...stack] }, '', PRODUCT_OVERLAYS.includes(id) ? productUrl() : undefined);
  syncOverlays(); syncProductMeta();
  const el = $('#' + id); const f = el.querySelector('button,input'); if (f) f.focus({ preventScroll: true });
}
const closeTop = () => { if (stack.length) history.back(); };
function closeAllThen(fn) { // close every overlay, then run fn once history has settled
  if (!stack.length) return fn();
  afterClose = fn; history.go(-stack.length);
}
window.addEventListener('popstate', e => {
  if (typeof coFrame !== 'undefined' && coFrame && !(e.state && e.state.checkout)) closeCheckout(true);   // Back while the checkout layer is open
  const st = e.state || { tab: 'home', stack: [] };
  stack = (st.stack || []).filter(id => OVERLAYS.includes(id) && !((id === 'sheet-quickbuy' || id === 'page-product') && !qb.p));
  if (st.tab && st.tab !== store.get().tab) showTab(st.tab);
  syncOverlays(); syncProductMeta();
  if (!stack.length && opener) { opener.focus?.({ preventScroll: true }); opener = null; }
  if (afterClose && !stack.length) { const f = afterClose; afterClose = null; f(); }
});
const PRODUCT_PATH = /^\/p\/([^/]+)\.html$/i.exec(window.__STM_PRODUCT_ROUTE_PATH || location.pathname);
const LEGACY_PRODUCT_HASH = /^#p-([A-Za-z0-9._~-]+)$/i.exec(location.hash);
const DEEP = new URLSearchParams(location.search).get('product') || new URLSearchParams(location.search).get('item') || (PRODUCT_PATH ? decodeURIComponent(PRODUCT_PATH[1]) : null) || (LEGACY_PRODUCT_HASH ? decodeURIComponent(LEGACY_PRODUCT_HASH[1]) : null);   // Query, legacy hash and direct static links open the same in-shell product view
const PRODUCT_ROUTE_SLUG = PRODUCT_PATH ? decodeURIComponent(PRODUCT_PATH[1]) : DEEP; // Keep the requested canonical product URL as the history base, including legacy query/hash landings.
let deepOpen = false;   // the product page for DEEP has been opened (by the fast path in section 9b, or after the full catalog)
/* /?cart=<product id>:<qty>,<product id>:<qty>: a shared cart link (the Share cart link button). The cart itself lives in each phone's own storage, so the link
   carries the lines. They are kept in sessionStorage until the catalog has added them, so a reload before that does not lose them. */
const CART_DEEP = (() => {
  const parse = raw => String(raw || '').split(',').slice(0, 40).map(x => { const [id, q] = x.split(':'); return { rowId: (id || '').trim(), qty: Math.max(1, Math.min(99, parseInt(q, 10) || 1)) }; })
    .filter(l => /^[a-z0-9][a-z0-9-]{0,120}$/i.test(l.rowId));
  const fromUrl = parse(new URLSearchParams(location.search).get('cart'));
  try {
    if (fromUrl.length) { sessionStorage.setItem('shell.pendingCart', JSON.stringify(fromUrl)); return fromUrl; }
    return parse((JSON.parse(sessionStorage.getItem('shell.pendingCart') || '[]') || []).map(l => l.rowId + ':' + l.qty).join(','));
  } catch { return fromUrl; }
})();
const TAB_DEEP = CART_DEEP.length ? 'cart' : new URLSearchParams(location.search).get('tab');   // /?tab=cart|categories|deals|account: the bottom nav of the static pages (shell-chrome.js); a shared cart link opens the cart
const Q_DEEP = (new URLSearchParams(location.search).get('q') || '').trim().slice(0, 80);   // /?q=<words>: the search box of the static pages
const CATEGORY_PATH = /^\/c\/([^/]+)\.html$/i.exec(location.pathname);
const CAT_DEEP = new URLSearchParams(location.search).get('cat') || (CATEGORY_PATH ? decodeURIComponent(CATEGORY_PATH[1]) : null);   // Query deep links and direct /c/<slug>.html pages open the in-shell category
/* A reload keeps the tab the customer was on: the browser hands back the state of the current history entry, and every tab hop stores its tab in it
   (goTab). The first view is Home only for a fresh visit or an unknown tab. The tab is shown at the very end of this file, once the views exist. */
const TABS = ['home', 'categories', 'deals', 'cart', 'account'];
const SAVED_TAB = (() => { try { const t = sessionStorage.getItem('shell.activeTab'); return TABS.includes(t) ? t : null; } catch { return null; } })();
const START_TAB = (!DEEP && history.state && TABS.includes(history.state.tab)) ? history.state.tab
  : (!DEEP && !CAT_DEEP && !Q_DEEP && TABS.includes(TAB_DEEP)) ? TAB_DEEP
  : (!DEEP && !CAT_DEEP && !Q_DEEP && SAVED_TAB) ? SAVED_TAB : 'home';
history.replaceState({ tab: START_TAB, stack: [] }, '', DEEP
  ? (PRODUCT_PATH ? location.pathname + location.hash : '/?product=' + encodeURIComponent(PRODUCT_ROUTE_SLUG) + location.hash)
  : (CAT_DEEP || TAB_DEEP || Q_DEEP) ? location.pathname : undefined); // Keep customer deep links on the shell route; direct /p/ documents remain in place.
scrim.addEventListener('click', closeTop);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeTop(); });
syncOverlays();

/* ---------- 4. Tabs / bottom nav ---------- */
const scrollPos = {};
function showTab(tab) {
  const prev = store.get().tab;
  scrollPos[prev] = window.scrollY;
  try { sessionStorage.setItem('shell.activeTab', tab); } catch {}
  store.set({ tab });
  $$('[data-view]').forEach(v => v.hidden = v.dataset.view !== tab);
  $$('#bottom-nav .nav-item').forEach(b => { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  $('#chips-wrap').hidden = tab !== 'home';
  $('#appbar').classList.remove('is-compact');
  if (tab === 'deals') { if (dealsCount) ls.set('dealsSeen', dealsCount); store.set({ dealsNew: 0 }); renderDeals(); }   // dealsCount is 0 until the catalog is in (a reload on Deals): syncDealsBadge saves it then
  syncProductMeta();   // the category address belongs to the Home tab only
  window.scrollTo(0, scrollPos[tab] || 0);
}
function goHome() {
  closeAllThen(() => {
    // Home always means the clean For you landing page, not the last saved category/search.
    store.set({ q: '', chip: 'all', sub: '', filters: { sort: 'rec', min: 0, max: 0, disc: false } });
    const search = $('#search'); if (search) search.value = '';
    try {
      sessionStorage.setItem('shell.activeTab', 'home');
      sessionStorage.removeItem('shell.activeCat');
    } catch {}
    scrollPos.home = 0;
    history.replaceState({ tab: 'home', stack: [] }, '', '/');
    showTab('home');
    scrollPos.home = 0;
    refreshGrid();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}
function goTab(tab) {
  if (tab === 'home') return goHome();
  closeAllThen(() => {
    const cur = store.get().tab;
    if (tab === cur) return window.scrollTo({ top: 0, behavior: 'smooth' });
    const st = { tab, stack: [] };
    // leaving Home adds one history entry so Back returns to Home; other tab hops replace
    if (cur === 'home') history.pushState(st, ''); else history.replaceState(st, '');
    showTab(tab);
  });
}

/* ---------- 5. Header scroll behaviour ---------- */
(() => {
  const bar = $('#appbar'); let lastY = window.scrollY, ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY, dy = y - lastY;
      if (y > 60 && dy > 6) bar.classList.add('is-compact');
      else if (dy < -6 || y < 10) bar.classList.remove('is-compact');
      if (Math.abs(dy) > 6) lastY = y;
      ticking = false;
    });
  }, { passive: true });
})();

/* ---------- 6. Product grid + skeletons ---------- */
const stars = r => `<span class="stars" style="--fill:${(r / 5 * 100).toFixed(0)}%" role="img" aria-label="${r} out of 5"></span>`;
function cardHTML(p, eager = false) {
  const d = discOf(p);
  return `<li class="card" data-id="${esc(p.id)}">
    <div class="relative aspect-square grid place-items-center text-6xl" style="background:${p.bg};overflow:hidden">${thumb(p, eager)}
      ${d ? `<span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-sale text-white text-2xs font-semibold">-${d}%</span>` : ''}
    </div>
    <div class="p-2">
      <p class="text-xs leading-4 line-clamp-2 min-h-8">${esc(p.name)}</p>
      <p class="mt-1 flex items-baseline gap-1 flex-wrap"><span class="text-sale font-bold text-sm">${p.sizes.length > 1 ? 'From ' : ''}KSh ${fmt(p.price)}</span>${p.old ? `<s class="text-mute text-2xs">${fmt(p.old)}</s>` : ''}</p>
      <div class="mt-1 flex items-center justify-between">
        <span class="flex items-center gap-1 text-2xs text-mute">${p.rating ? `${stars(p.rating)}<span>(${p.reviews})</span>` : p.sizes.length > 1 ? `${p.sizes.length} sizes` : ''}</span>
        <button class="icon-btn bg-brand text-white !w-7 !h-7" data-add="${p.id}" aria-label="Add ${esc(p.name)} to cart"><svg class="w-4 h-4"><use href="#i-plus"/></svg></button>
      </div>
    </div></li>`;
}
const SKELETON = `<li class="card pointer-events-none" aria-hidden="true"><div class="skel aspect-square !rounded-none"></div><div class="p-2 space-y-2"><div class="skel h-8 w-full"></div><div class="skel h-4 w-1/2"></div><div class="flex items-center justify-between"><div class="skel h-3 w-1/2"></div><div class="skel h-7 w-7 rounded-full"></div></div></div></li>`;
const skeletons = n => SKELETON.repeat(n);

const grid = $('#grid'), sentinel = $('#sentinel'), EMPTY_TEXT = $('#grid-empty').textContent;
function showGridError() {
  const el = $('#grid-empty');
  // This is an explicit network-error message, not the no-results empty state; SSR cards remain visible beneath it.
  el.innerHTML = 'Could not load products. <button class="underline text-brand" data-retry>Try again</button><br><a class="underline text-brand" href="/">Reload the shell</a>';
  el.hidden = false;
  el.setAttribute('aria-hidden', 'false');
}
const feed = { page: 1, hasMore: true, loading: false, token: 0, items: new Map() };

function query() {
  const s = store.get();
  return { cat: s.chip, sub: s.sub, q: s.q, ...s.filters };
}
async function loadPage(reset) {
  if (feed.loading && !reset) return;
  let keepSSR = false;
  if (reset) {
    feed.page = 1; feed.hasMore = true; feed.token++;
    const q = query();
    keepSSR = q.cat === 'all' && !q.sub && !q.q && q.sort === 'rec' && !q.disc && !q.min && !q.max && !!grid.querySelector('.ssr-product-card');
    if (!keepSSR) grid.innerHTML = ''; // preserve crawlable cards for the default home view until the live response succeeds
    $('#grid-empty').hidden = true;
    $('#grid-empty').setAttribute('aria-hidden', 'true');
  }
  if (!feed.hasMore) return;
  const token = feed.token; feed.loading = true;
  grid.insertAdjacentHTML('beforeend', skeletons(reset ? 6 : 4));
  let res;
  try { res = await fetchProducts({ ...query(), page: feed.page }); }
  catch (e) {
    if (token !== feed.token) return;
    $$('.card[aria-hidden="true"]', grid).forEach(n => n.remove());
    feed.loading = false; feed.hasMore = false; showGridError(); window.STM_LAST_ERROR = String(e && e.message || e); console.error('Catalogue load failed:', e);
    const eb = $('#grid-empty'); if (eb) eb.insertAdjacentHTML('beforeend', '<br><small style="color:#64748b">Details: ' + esc(window.STM_LAST_ERROR) + '</small>'); return;
  }
  if (token !== feed.token) return;            // a newer query started: drop this stale answer
  const { items, hasMore } = res;
  $$('.card[aria-hidden="true"]', grid).forEach(n => n.remove());
  const keepFallback = keepSSR && items.length === 0 && !!grid.querySelector('.ssr-product-card');
  if (!keepFallback) {
    $$('.ssr-product-card', grid).forEach(n => n.remove()); // replace SSR only after a successful response with usable products
    items.forEach(p => feed.items.set(p.id, p));
    const categoryView = query().cat !== 'all';
    grid.insertAdjacentHTML('beforeend', items.map((p, i) => cardHTML(p, categoryView && feed.page === 1 && i === 0)).join(''));
  }
  feed.page++; feed.hasMore = hasMore; feed.loading = false;
  const em = $('#grid-empty');
  em.textContent = EMPTY_TEXT;
  const s = store.get();
  const activeFilter = !!String(s.q || '').trim() || s.chip !== 'all' || !!s.sub || !!s.filters.disc || !!s.filters.min || !!s.filters.max;
  const hasVisibleProducts = !!grid.querySelector('.card:not([aria-hidden="true"])');
  em.hidden = !activeFilter || hasVisibleProducts;
  em.setAttribute('aria-hidden', em.hidden ? 'true' : 'false');
  if (feed.hasMore && store.get().tab === 'home' && sentinel.getBoundingClientRect().top < innerHeight + 400) loadPage(false);
}
new IntersectionObserver(es => { if (es[0].isIntersecting && store.get().tab === 'home') loadPage(false); }, { rootMargin: '400px' }).observe(sentinel);

function refreshGrid() {
  const s = store.get(), cat = CATS.find(c => c.id === s.chip);
  $('#grid-title').textContent = s.q ? `Results for "${s.q}"` : s.sub || (cat ? cat.name : 'Recommended for you');
  renderChips(); loadPage(true); syncProductMeta();   // the address bar follows the open category (see catUrl)
}
async function renderDeals() {
  const el = $('#deals-grid'); if (el.dataset.loaded) return;
  el.innerHTML = skeletons(6);
  let items;
  try { ({ items } = await fetchProducts({ sort: 'disc', disc: true, size: 20 })); }
  catch (e) { el.innerHTML = '<li class="text-center text-mute py-10" style="grid-column:1/-1">Could not load deals. <button class="underline text-brand" data-retry-deals>Try again</button></li>'; return; }
  items.forEach(p => feed.items.set(p.id, p));
  el.innerHTML = items.map(p => cardHTML(p)).join(''); el.dataset.loaded = '1';
}

/* ---------- 7. Chips, category view, drawer ---------- */
function renderChips() {
  const s = store.get(), CHIPS = [{ id: 'all', name: 'For you' }, ...CATS];
  $('#chips').innerHTML = CHIPS.map(c => `<button class="chip" role="tab" data-chip="${esc(c.id)}" aria-selected="${c.id === s.chip}">${esc(c.name)}</button>`).join('');
  $('#chips [aria-selected="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
}
function selectCategory(chip, sub = '') {
  store.set({ chip, sub, q: '' }); $('#search').value = '';
  if (store.get().tab !== 'home') goTab('home'); // goTab keeps history consistent
  refreshGrid();
}
let sideCat = '__top';
/* Photo for a tile: the first product photo in that category (and sub-category); the emoji shows if there is none or it fails to load. */
const SERVICE_TILE_PHOTO = '/product-photos/jacto-hd-550-knapsack-sprayer-20-litres.jpg'; // Local Stermont sprayer photo; avoids dependency on an unavailable third-party image host.
const photoOf = (cat, sub) => (PRODUCTS.find(p => p.cat === cat && (!sub || p.sub === sub) && p.img) || {}).img || '';
const tile = (attrs, label, img, emoji, bg) => `<li><button class="tap w-full flex flex-col items-center gap-1.5" ${attrs}>
      <span class="grid place-items-center overflow-hidden rounded-lg text-3xl" style="width:64px;height:64px;background:${bg}">${img ? thumb({ img, emoji }) : esc(emoji || '')}</span>
      <span class="text-xs text-center leading-4">${esc(label)}</span></button></li>`;
function renderCategoriesView() {
  if (!CATS.length) { $('#cat-side').innerHTML = ''; $('#cat-main').innerHTML = '<p class="text-mute text-sm py-6 text-center">Loading categories&hellip;</p>'; return; }
  const c = sideCat === '__top' ? null : (CATS.find(x => x.id === sideCat) || null);
  sideCat = c ? c.id : '__top';
  /* Rail icon: a real product photo of that category (emoji if none or it fails to load); Top Categories keeps its star. */
  const railIcon = (icon, img) => img ? `<span class="grid place-items-center overflow-hidden rounded-lg shrink-0" style="width:44px;height:44px;font-size:24px;line-height:1;background:#fff;border:1px solid #eee">${thumb({ img, emoji: icon })}</span>` : `<span style="font-size:26px;line-height:1">${icon}</span>`;
  const rail = (id, icon, name, img) => `<button class="cat-side" role="tab" data-side="${esc(id)}" aria-selected="${id === sideCat}" style="display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;padding:14px 4px">${railIcon(icon, img)}<span>${esc(name)}</span></button>`;
  const svcRail = `<a class="cat-side" href="/services/" style="display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;padding:14px 4px;text-decoration:none;color:inherit"><span class="grid place-items-center overflow-hidden rounded-lg shrink-0" style="width:44px;height:44px;font-size:24px;line-height:1;background:#fff;border:1px solid #eee">${thumb({ img: SERVICE_TILE_PHOTO, emoji: '\u{1F6E0}\uFE0F' })}</span><span>Services</span></a>`;
  $('#cat-side').innerHTML = rail('__top', '⭐', 'Top Categories') + svcRail + CATS.map(x => rail(x.id, x.icon, x.name, photoOf(x.id))).join('');
  if (!c) {
    $('#cat-main').innerHTML = `<div class="mb-3 font-semibold">Top Categories</div>
      <ul class="grid grid-cols-3 gap-y-4 gap-x-2"><li><a class="tap w-full flex flex-col items-center gap-1.5" href="/services/" style="text-decoration:none;color:inherit"><span class="grid place-items-center overflow-hidden rounded-lg text-3xl" style="width:64px;height:64px;background:#f3ecff">${thumb({ img: SERVICE_TILE_PHOTO, emoji: '\u{1F6E0}\uFE0F' })}</span><span class="text-xs text-center leading-4">Services</span></a></li>${CATS.map(x => tile(`data-cat-all="${esc(x.id)}"`, x.name, photoOf(x.id), x.icon, '#fff')).join('')}</ul>`;
    return;
  }
  $('#cat-main').innerHTML = `<button class="tap w-full text-left mb-3 flex items-center justify-between font-semibold" data-cat-all="${esc(c.id)}">${esc(c.name)}<span class="text-xs text-brand font-normal">View all &rsaquo;</span></button>
    <ul class="grid grid-cols-3 gap-y-4 gap-x-2">${c.subs.length ? c.subs.map(sb => tile(`data-cat="${esc(c.id)}" data-sub="${esc(sb)}"`, sb, photoOf(c.id, sb), c.icon, '#fff')).join('')
      : tile(`data-cat-all="${esc(c.id)}"`, 'All ' + c.name, photoOf(c.id), c.icon, '#fff')}</ul>`;
}
function renderDrawer() {
  const svc = `<li><a href="/services/" class="tap w-full flex items-center gap-3 px-4 py-3.5 border-b border-line text-left font-semibold text-brand"><span class="text-xl">\u{1F6E0}\uFE0F</span>Services<span class="ml-auto text-xs font-normal">Pest control, CCTV, solar &rsaquo;</span></a></li>`;
  /* Each category shows a real product photo from the shop (first product with a photo in it); the emoji shows if there is none or it fails to load. */
  $('#drawer-cats').innerHTML = svc + CATS.map(c => `<li><button class="tap w-full flex items-center gap-3 px-4 py-2.5 border-b border-line text-left" data-drawer-cat="${esc(c.id)}"><span class="grid place-items-center overflow-hidden rounded-lg text-xl shrink-0" style="width:44px;height:44px;background:#fff;border:1px solid #eee">${thumb({ img: photoOf(c.id), emoji: c.icon })}</span>${esc(c.name)}</button></li>`).join('');
}

/* ---------- 8. Filters sheet ---------- */
const activeFilterCount = f => (f.sort !== 'rec') + !!f.min + !!f.max + f.disc;
function syncFilterUI() {
  const f = store.get().filters;
  $$('#f-sort .chip').forEach(b => b.setAttribute('aria-selected', String(b.dataset.sort === f.sort)));
  $('#f-min').value = f.min || ''; $('#f-max').value = f.max || ''; $('#f-disc').checked = f.disc;
  const n = activeFilterCount(f), badge = $('#filter-count'); badge.hidden = !n; badge.textContent = `(${n})`;
}
let draftSort = 'rec';
$('#f-sort').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  draftSort = b.dataset.sort; $$('#f-sort .chip').forEach(x => x.setAttribute('aria-selected', String(x === b)));
});
$('#f-apply').addEventListener('click', () => {
  store.set({ filters: { sort: draftSort, min: +$('#f-min').value || 0, max: +$('#f-max').value || 0, disc: $('#f-disc').checked } });
  syncFilterUI(); refreshGrid(); closeTop();
});
$('#f-reset').addEventListener('click', () => {
  draftSort = 'rec'; store.set({ filters: { sort: 'rec', min: 0, max: 0, disc: false } }); syncFilterUI(); refreshGrid();
});

/* ---------- 9. Quick buy sheet ---------- */
const qb = { p: null, size: '', qty: 1, shown: '' };
let editingCartKey = ''; // Existing cart line being changed from the cart screen.
function packOptions(sizes, selected, dataAttr) {
  return sizes.map(s => {
    const active = s.label === selected;
    const style = 'box-sizing:border-box;display:flex;flex-direction:column;align-items:flex-start;align-self:stretch;justify-content:center;gap:4px;min-width:0;width:100%;height:auto;min-height:92px;padding:12px 14px;overflow:visible;border:1px solid ' + (active ? '#7c3aed' : '#e5e7eb') + ';border-radius:12px;background:' + (active ? '#f5f0ff' : '#fff') + ';color:#1f2937;text-align:left;white-space:normal;overflow-wrap:anywhere;line-height:1.3';
    return `<button type="button" class="chip pack-option" ${dataAttr}="${esc(s.label)}" aria-selected="${active}" aria-pressed="${active}" style="${style}"><span style="font-size:12px;font-weight:600">${esc(s.label)}</span><strong style="font-size:14px;color:#6d28d9">KSh ${fmt(s.price)}</strong>${s.old ? `<s style="font-size:11px;color:#6b7280">KSh ${fmt(s.old)}</s>` : ''}${active ? '<small class="pack-selected-badge">Selected</small>' : ''}</button>`;
  }).join('');
}
function renderQB() {
  const { p } = qb; if (!p) return;
  const sz = sizeOf(p, qb.size);
  $('#qb-img').style.background = p.bg; $('#qb-img').style.overflow = 'hidden'; $('#qb-img').innerHTML = thumb(p, true);
  $('#qb-name').textContent = p.name; $('#qb-price').textContent = 'KSh ' + fmt(sz.price);
  $('#qb-old').textContent = sz.old ? 'KSh ' + fmt(sz.old) : '';
  $('#qb-qty').textContent = qb.qty;
  $('#qb-sizes').hidden = p.sizes.length <= 1;
  $('#qb-sizes').innerHTML = packOptions(p.sizes, qb.size, 'data-size');
  if (qb.shown !== sz.rowId) { qb.shown = sz.rowId; renderDetails(sz.rowId); }   // quantity changes do not reload the details
  syncProductMeta();
}
/* Details (description, unit, stock, extra photos, page link) are fetched when a product is opened, not with the list: the descriptions are long
   (about 500 words for the agrochemicals), so loading all of them up front would slow the grid. Only named columns are read (never `cost`). */
/* @desc-start  (pure helpers; mobile-shell/description.test.mjs runs this block on its own) */
/* Section labels are matched in UPPERCASE only and only at a word start. The old case-insensitive patterns turned ordinary words ("use" in "Ready-to-use", "used", "before use", "get delivery", "Order ...") into headings and cut sentences in half. */
function splitFaq(body) {
  const sentences = String(body).replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+(?=[A-Z0-9])/);
  const items = []; let cur = null;
  for (const s of sentences) {
    if (/\?$/.test(s)) { cur = { q: s, a: [] }; items.push(cur); }
    else if (cur) cur.a.push(s);
    else return null;
  }
  return items.length >= 2 && items.every(i => i.a.length) ? items.map(i => ({ q: i.q, a: i.a.join(' ') })) : null;
}
/* Authored heading lines (owner request 2026-11-26): catalogue descriptions write each sub-topic as its own short line
   ("Where it may be useful", "Choosing the correct pack size", "CHOOSING THE 200G PACK"). Those lines are real headings and must render
   like "Product overview" (purple), not collapse into body text. Conservative on purpose: a heading is a short line with no end punctuation and no
   "Label: value" shape, in a run of at most 3, followed by a real paragraph (or a FAQ question); at least two such runs are needed; the first line is
   lead text. Keep in sync with findHeadingLines() in product-description-html.mjs. */
const HEADING_ACRONYMS = /\b(pcpb|ksh|m-pesa|ppe|sms|usb|vat|kebs|ppck|kephis|npk)\b/gi;
function headingCase(s) {
  if (s !== s.toUpperCase()) return s;
  const t = s.toLowerCase();
  return (t.charAt(0).toUpperCase() + t.slice(1)).replace(HEADING_ACRONYMS, m => m.toUpperCase());
}
function findHeadingLines(raw) {
  const lines = []; let off = 0;
  String(raw).split('\n').forEach(text => { lines.push({ text, at: off + (text.length - text.trimStart().length), end: off + text.length }); off += text.length + 1; });
  const clean = t => t.trim().replace(/^\*\*(.+?)\*\*$/, '$1').replace(/\s*:$/, '').trim();
  const isHeadingLine = t => { const s = clean(t); return s.length >= 3 && s.length <= 90 && /^[A-Z0-9]/.test(s) && !/[.!?,;:]$/.test(s) && !/[.!?]\s/.test(s) && s.split(/\s+/).length <= 12 && !/^[A-Z][^:]{0,40}:\s+\S/.test(s); };
  const idx = []; lines.forEach((l, i) => { if (l.text.trim()) idx.push(i); });
  const out = []; let runs = 0;
  for (let k = 1; k < idx.length; ) {
    if (!isHeadingLine(lines[idx[k]].text)) { k++; continue; }
    let e = k; while (e + 1 < idx.length && isHeadingLine(lines[idx[e + 1]].text)) e++;
    const next = e + 1 < idx.length ? lines[idx[e + 1]].text.trim() : '';
    if (e - k + 1 <= 3 && (next.length >= 40 || /\?$/.test(next))) {
      runs++; for (let j = k; j <= e; j++) { const l = lines[idx[j]]; out.push({ at: l.at, end: l.end, title: headingCase(clean(l.text)), line: true }); }
    }
    k = e + 1;
  }
  return runs >= 2 ? out : [];
}
/* Authored titles that behave like a known section: the FAQ accordion and the ordering card. Everything else keeps its own wording. */
function sectionKind(c) {
  if (!c.line) return c.title;
  if (/^(frequently asked questions|faqs?|common questions)$/i.test(c.title)) return 'Frequently asked questions';
  if (/^ordering\b|^order(?:ing)? from\b|^delivery\b/i.test(c.title)) return 'Ordering, payment & delivery';
  return c.title;
}
/* Normalise legacy raw/escaped markup and remove editorial placeholder sentences before customer rendering. */
function normalizeDescriptionMarkup(source) {
  return String(source || '')
    .replace(/&lt;(\/?(?:h2|h3|h4|p|strong|b|br|ul|ol|li|a)\b[^&]*?)&gt;/gi, '<$1>')
    .replace(/<h2\b[^>]*>([\s\S]*?)<\/h2\s*>/gi, '\n## $1\n')
    .replace(/<h3\b[^>]*>([\s\S]*?)<\/h3\s*>/gi, '\n### $1\n')
    .replace(/<h4\b[^>]*>([\s\S]*?)<\/h4\s*>/gi, '\n#### $1\n')
    .replace(/<p\b[^>]*>/gi, '\n\n').replace(/<\/p\s*>/gi, '\n\n')
    .replace(/<strong\b[^>]*>|<b\b[^>]*>/gi, '**').replace(/<\/strong\s*>|<\/b\s*>/gi, '**')
    .replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<a\b[^>]*>([\s\S]*?)<\/a\s*>/gi, '$1')
    .replace(/<li\b[^>]*>/gi, '\n- ').replace(/<\/li\s*>/gi, '')
    .replace(/<\/?(?:ul|ol)\b[^>]*>/gi, '\n')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;/gi, "'")
    .replace(/<[^>]*>/g, '');
}
function removeUnconfirmedDescriptionSentences(source) {
  return String(source || '').split('\n').map(line => {
    if (/^\s*#{1,4}\s/.test(line)) return line;
    return line.split(/(?<=[.!?])\s+(?=[A-Z0-9])/).filter(sentence => !/\bnot\s+confirmed\b/i.test(sentence)).join(' ');
  }).join('\n');
}
/* Markdown marks must never reach the shopper: links keep their words, bold markers go. */
function plainMarks(t) { return String(t).replace(/\[([^\]]+)\]\([^)\s]*\)/g, '$1').replace(/\*\*/g, '').trim(); }
/* "- item" lines become a real list; the lines around them stay paragraphs. */
function dashBlocks(body) {
  const lines = String(body).split('\n').map(x => x.trim()).filter(Boolean);
  if (lines.filter(x => /^[-–]\s+/.test(x)).length < 2) return null;
  const out = [];
  lines.forEach(x => {
    if (!/^[-–]\s+/.test(x)) return out.push({ text: x });
    const last = out[out.length - 1], item = x.replace(/^[-–]\s+/, '');
    if (last && last.items) last.items.push(item); else out.push({ items: [item] });
  });
  return out;
}
function isStandaloneDescriptionLabel(raw, re, match) {
  const local = match[0].search(/[A-Z]/i);
  if (local < 0) return false;
  const labelAt = match.index + local;
  const lineStart = raw.lastIndexOf('\n', labelAt - 1) + 1;
  const lineEnd = raw.indexOf('\n', labelAt);
  const line = raw.slice(lineStart, lineEnd < 0 ? raw.length : lineEnd).trim();
  const lineRe = new RegExp(re.source, 'i');
  const lineMatch = lineRe.exec(line);
  return !!lineMatch && lineMatch[0].trim() === line;
}
function splitProductDescription(source) {
  const raw = removeUnconfirmedDescriptionSentences(normalizeDescriptionMarkup(source).replace(/\\r\\n|\\n|\\r/g, '\n').replace(/\bundefined\b/gi, '').replace(/\s*Search phrases relevant to this advert include[\s\S]*$/i, '').replace(/\s*(?:WHO MAY NEED THIS PRODUCT|PLANNING FOR USE|PRODUCT BUYING GUIDE):[\s\S]*$/i, '')
    .replace(/^\s*#(?!#)[^#\n]*(?=##|\n|$)/, '')              // "# Product name" title line: the page already shows the name
    .replace(/^###\s+(.+?)\s*$/gm, 'Q: $1').trim());
  if (!raw) return [];
  const labels = [
    ['Product overview', /(?:^|\s)(?:PRODUCT SUMMARY|PRODUCT OVERVIEW|OVERVIEW|ABOUT THIS PRODUCT|INTRODUCTION)\s*:?\s*/g],
    ['Key features & benefits', /(?:^|\s)(?:KEY PRODUCT FEATURES|KEY FEATURES(?:\s*(?:&|AND)\s*BENEFITS)?|FEATURES(?:\s*(?:&|AND)\s*BENEFITS)?|BENEFITS)\s*:?\s*/g],
    ['Specifications & details', /(?:^|\s)(?:SPECIFICATIONS(?:\s*(?:&|AND)\s*KEY DETAILS)?|TECHNICAL DETAILS|PRODUCT DETAILS|KEY DETAILS)\s*:?\s*/g],
    ['Uses & applications', /(?:^|\s)(?:WHERE IT HELPS|USES?(?:\s*(?:&|AND)\s*APPLICATIONS?)?|APPLICATIONS?|WHO MAY NEED THIS PRODUCT|IDEAL FOR)\s*:?\s*/g],
    ['How to use', /(?:^|\s)(?:HOW TO USE(?: IT)?|DIRECTIONS FOR USE|USAGE INSTRUCTIONS|PLANNING FOR USE)\s*:?\s*/g],
    ['Before you start', /(?:^|\s)BEFORE YOU START\s*:?\s*/g],
    ['Safety information', /(?:^|\s)(?:SAFETY\s+INFORMATION\s+AND\s+RESPONSIBLE\s+HANDLING|SAFETY(?:\s+AND\s+RESPONSIBLE\s+HANDLING|\s+INFORMATION|\s+PRECAUTIONS|\s+PROTOCOLS)?|IMPORTANT SAFETY NOTES|PRECAUTIONS)\s*:?\s*/g],
    ['Storage & handling', /(?:^|\s)(?:STORAGE(?:\s*(?:&|AND)\s*(?:HANDLING|DISPOSAL))?|HANDLING|DISPOSAL)\s*:?\s*/g],
    ['Frequently asked questions', /(?:^|\s)(?:FREQUENTLY ASKED QUESTIONS|FAQS?|COMMON QUESTIONS)\s*:?\s*/g],
    ['Ordering, payment & delivery', /(?:^|\s)(?:ORDER(?:ING)?(?:\s*(?:&|AND)\s*(?:DELIVERY|PAYMENT))?|AVAILABILITY(?:\s*(?:&|AND)\s*DELIVERY)?|DELIVERY(?:\s*(?:&|AND)\s*PAYMENT)?|PAYMENT(?:\s*(?:&|AND)\s*DELIVERY)?)\s*:?\s*/g],
    ['Important buying notes', /(?:^|\s)(?:IMPORTANT NOTES|BUYING NOTES|PLEASE NOTE|IMPORTANT INFORMATION)\s*:?\s*/g]
  ];
  const authoredLineHits = findHeadingLines(raw);
  const found = [];
  labels.forEach(([title, re]) => { re.lastIndex = 0; let m; while ((m = re.exec(raw))) if (isStandaloneDescriptionLabel(raw, re, m)) found.push({ at: m.index, end: re.lastIndex, title }); });
  /* Authored heading lines win over a known label that only covers part of their line; a label that covers the whole line stays the label. */
  const lineHits = authoredLineHits.filter(h => !found.some(l => l.at < h.end && l.end > h.at && l.end >= h.end));
  if (lineHits.length) {
    const labelHits = found.filter(l => !lineHits.some(h => l.at < h.end && l.end > h.at));
    found.length = 0; found.push(...labelHits, ...lineHits);
  }
  /* Markdown headings: "## Title" starts a purple card; "### Title" is a purple subtitle (inside FAQs it is a question). */
  const md = []; const mdRe = /^[ \t]*(#{2,3})[ \t]*(.+?)[ \t#]*$/gm; let h2 = '', mm;
  while ((mm = mdRe.exec(raw))) {
    const title = plainMarks(mm[2]).replace(/\s*:$/, '');
    if (mm[1] === '##') h2 = title;
    else if (/\?$/.test(title) || /^(frequently asked questions|faqs?)$/i.test(h2)) continue;
    md.push({ at: mm.index, end: mdRe.lastIndex, title, line: true, sub: mm[1] === '###' });
  }
  if (md.length) {
    const rest = found.filter(l => !md.some(h => l.at < h.end && l.end > h.at));
    found.length = 0; found.push(...rest, ...md);
  }
  found.sort((a, b) => a.at - b.at);
  // Text before the first label is the overview; the text after each label belongs to THAT label's heading.
  // Consecutive authored heading lines with no text between them stay together: the first is the card title, the next ones are purple subtitles.
  const sections = []; let pos = 0, chain = [{ title: 'Product overview' }];
  const flush = body => sections.push({ title: chain[0].title, subs: chain.slice(1).map(c => c.title), kind: sectionKind(chain[chain.length - 1]), body });
  found.forEach(h => {
    if (h.at < pos) return;
    const body = raw.slice(pos, h.at).trim();
    if (body) { flush(body); chain = [h]; }
    else if (h.line && chain[chain.length - 1].line && (h.sub || !md.includes(h))) chain.push(h);
    else chain = [h];
    pos = h.end;
  });
  const tail = raw.slice(pos).trim(); if (tail) flush(tail);
  const merged = [];
  sections.forEach(s => {
    s.body = plainMarks(s.body.replace(/^[ \t]*#{1,6}[ \t]*/gm, ''));
    if (s.kind === 'Frequently asked questions' || /^(frequently asked questions|faqs?)$/i.test(s.title)) { s.kind = 'Frequently asked questions'; s.body = s.body.replace(/^[ \t]*(?:\d{1,2}[.)]|Q:)[ \t]+/gim, ''); }
    if (!s.body) return;
    const prev = merged.find(x => x.title === s.title); if (prev) prev.body += '\n' + s.body; else merged.push({ ...s });
  });
  return merged;
}
const PC_TAB = { 'Product overview': 'Overview', 'Key features & benefits': 'Features', 'Specifications & details': 'Specs', 'Uses & applications': 'Uses', 'How to use': 'How to use', 'Before you start': 'Prepare', 'Safety information': 'Safety', 'Storage & handling': 'Storage', 'Frequently asked questions': 'FAQs', 'Ordering, payment & delivery': 'Ordering', 'Important buying notes': 'Notes' };
/* "Label: value" bullets become a two-column table (only when EVERY bullet has that shape). */
function parseSpecs(items) {
  const rows = items.map(t => String(t).match(/^([^:]{2,40}):\s*(\S[\s\S]*)$/));
  return rows.length >= 2 && rows.every(Boolean) ? rows.map(r => [r[1].trim(), r[2].trim()]) : null;
}
/* Instructions written as sentences become numbered steps. */
function splitSteps(body) {
  const s = String(body).replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+(?=[A-Z0-9])/).filter(Boolean);
  return s.length >= 2 ? s : null;
}
/* @desc-end */
/* @render-start */
const PC_CSS = `#pp-desc, #qb-desc { white-space:normal !important; overflow-wrap:anywhere; } .product-copy-section { margin: 0 0 14px; padding: 15px 14px 13px; border: 1px solid #ece7f5; border-radius: 14px; background: #fff; box-shadow: 0 2px 8px rgba(34, 20, 60, .045); } .product-copy-section h3 { margin: 0 0 10px; padding: 0 0 9px; color: #5b21b6; font-size: 15px; line-height: 1.3; font-weight: 750; letter-spacing: -.01em; border-bottom: 1px solid #eee8f8; } .product-copy-section p { margin: 0 0 9px; color: #393543; font-size: 13.5px; line-height: 1.7; } .product-copy-section p:last-child { margin-bottom: 0; } .product-copy-section ul { display: grid; gap: 8px; margin: 4px 0 1px; padding: 0; list-style: none; } .product-copy-section li { position: relative; padding-left: 19px; color: #393543; font-size: 13.5px; line-height: 1.6; } .product-copy-section li::before { content: ""; position: absolute; left: 2px; top: .62em; width: 7px; height: 7px; border-radius: 50%; background: #8b5cf6; }
.pc-tabs{display:flex;gap:8px;overflow-x:auto;margin:0 -16px 12px;padding:8px 16px 10px;position:sticky;top:0;z-index:4;background:#fff;border-bottom:1px solid #ece7f5;scrollbar-width:none}
.pc-tabs::-webkit-scrollbar{display:none}
.pc-tabs a{flex:none;padding:7px 13px;border-radius:999px;border:1px solid #e0d8f0;background:#faf8ff;color:#5b21b6;font-size:12.5px;font-weight:700;text-decoration:none;white-space:nowrap}
.pc-tabs a.on{background:#7c3aed;border-color:#7c3aed;color:#fff}
.product-copy-section{scroll-margin-top:54px}
.product-copy-section ul.pc-tick li::before{content:"\\2713";background:none;width:auto;height:auto;border-radius:0;left:0;top:0;color:#15803d;font-weight:800;font-size:13px}
.product-copy-section ul.pc-tick li{padding-left:22px}
.pc-spec{width:100%;border-collapse:collapse;font-size:13px}
.pc-spec th,.pc-spec td{padding:9px 10px;border:1px solid #ece7f5;text-align:left;vertical-align:top;line-height:1.5}
.pc-spec th{width:40%;background:#f6f3fc;color:#4a3d6b;font-weight:650}
.pc-steps{counter-reset:pc;list-style:none;margin:4px 0 0;padding:0;display:grid;gap:11px}
.pc-steps li{position:relative;padding-left:36px;counter-increment:pc;color:#393543;font-size:13.5px;line-height:1.6}
.pc-steps li::before{content:counter(pc);position:absolute;left:0;top:0;width:25px;height:25px;border-radius:50%;background:#7c3aed;color:#fff;font-weight:800;font-size:12px;display:grid;place-items:center}
.product-copy-section.pc-warn{border-color:#f3d79a;background:#fffaf0}
.product-copy-section.pc-warn h3{color:#92400e}
.product-copy-section.pc-warn h3::before{content:"\\26A0\\FE0F  "}
details.pc-q{border-top:1px solid #eee7f7;padding:2px 0}
details.pc-q:first-of-type{border-top:0}
details.pc-q summary{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:11px 0;font-weight:700;font-size:13.5px;line-height:1.45;color:#2b2540;cursor:pointer;list-style:none}
details.pc-q summary::-webkit-details-marker{display:none}
details.pc-q summary::after{content:"+";flex:none;width:22px;height:22px;border-radius:50%;background:#f1ebff;color:#5b21b6;font-weight:800;display:grid;place-items:center}
details.pc-q[open] summary::after{content:"\\2212"}
details.pc-q p{margin:0 0 12px;padding-right:6px}
.product-copy-section.pc-order{background:#faf8ff;box-shadow:none}
.product-copy-section h4.pc-sub{margin:14px 0 8px;color:#5b21b6;font-size:14.5px;line-height:1.35;font-weight:700;letter-spacing:-.005em}`;
function renderProductDescription(target, source) {
  const root = $(target); if (!root) return;
  root.replaceChildren();
  if (!document.getElementById('pc-style')) { const st = document.createElement('style'); st.id = 'pc-style'; st.textContent = PC_CSS + `
.stm-till-banner{box-sizing:border-box;display:block;width:100%;max-width:760px;margin:16px auto;padding:0;overflow:hidden;background:#fff;text-align:center}
.stm-till-banner__image{display:block;width:100%;height:auto;max-width:100%;object-fit:contain}
`; document.head.appendChild(st); }
  const sections = splitProductDescription(source);
  if (!sections.length) { root.textContent = 'Product information will be updated shortly.'; }
  const uid = String(target).replace(/[^a-z0-9]/gi, '') + '-s';
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const cards = [];
  sections.forEach((section, i) => {
    const card = el('section', null, 'product-copy-section'); card.id = uid + i;
    const kind = section.kind || section.title;      // authored headings keep their own wording; kind only decides the layout
    card.appendChild(el('h3', section.title));
    (section.subs || []).forEach(t => card.appendChild(el('h4', t, 'pc-sub')));
    const startsWithBullet = /^\s*[•●▪]/.test(section.body);
    const bullets = section.body.split(/\s*[•●▪]\s*/).map(x => x.trim()).filter(Boolean);
    const isList = bullets.length > 1 || (startsWithBullet && bullets.length);
    const faq = kind === 'Frequently asked questions' ? splitFaq(section.body) : null;
    const specs = isList && kind === 'Specifications & details' ? parseSpecs(bullets) : null;
    const steps = !isList && kind === 'How to use' ? splitSteps(section.body) : null;
    const dashed = !faq && !isList ? dashBlocks(section.body) : null;
    if (dashed) {
      dashed.forEach(b => {
        if (!b.items) return card.appendChild(el('p', b.text));
        const ul = el('ul'); b.items.forEach(item => ul.appendChild(el('li', item))); card.appendChild(ul);
      });
    } else if (faq) {
      faq.forEach((item, k) => { const d = el('details', null, 'pc-q'); if (k === 0) d.open = true; d.appendChild(el('summary', item.q)); d.appendChild(el('p', item.a)); card.appendChild(d); });
    } else if (specs) {
      const t = el('table', null, 'pc-spec'), tb = el('tbody'); specs.forEach(([k, v]) => { const tr = el('tr'); const th = el('th', k); th.scope = 'row'; tr.append(th, el('td', v)); tb.appendChild(tr); }); t.appendChild(tb); card.appendChild(t);
    } else if (steps) {
      const ol = el('ol', null, 'pc-steps'); steps.forEach(x => ol.appendChild(el('li', x))); card.appendChild(ol);
    } else if (isList) {
      const lead = startsWithBullet ? '' : bullets.shift(); if (lead) card.appendChild(el('p', lead));
      const ul = el('ul', null, /^(Key features|Before you start)/.test(kind) ? 'pc-tick' : ''); bullets.forEach(item => ul.appendChild(el('li', item.replace(/^[-–]\s*/, '')))); card.appendChild(ul);
    } else {
      section.body.split(/\n\s*\n|(?<=[.!?])\s+(?=[A-Z0-9“"'])/).forEach(t => { if (t.trim()) card.appendChild(el('p', t.trim())); });
    }
    if (kind === 'Safety information') card.classList.add('pc-warn');
    if (kind.startsWith('Ordering')) card.classList.add('pc-order');
    cards.push(card);
  });
  if (cards.length >= 3) {
    const nav = el('nav', null, 'pc-tabs'); nav.setAttribute('aria-label', 'Product information sections');
    sections.forEach((section, i) => {
      if ((section.kind || section.title).startsWith('Ordering')) return;
      const a = el('a', PC_TAB[section.title] || (section.title.length > 24 ? section.title.slice(0, 24).replace(/\s+\S*$/, '') + '…' : section.title)); a.href = '#' + uid + i;
      a.addEventListener('click', ev => { ev.preventDefault(); nav.querySelectorAll('a').forEach(x => x.classList.remove('on')); a.classList.add('on'); cards[i].scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      nav.appendChild(a);
    });
    root.appendChild(nav);
  }
  cards.forEach(c => root.appendChild(c));
  const till = el('aside', null, 'stm-till-banner'); till.setAttribute('aria-label', 'Stermont Arcade exact Buy Goods Till banner, number 7404546');
  const tillImage = el('img', null, 'stm-till-banner__image');
  tillImage.src = '/assets/stermont-mpesa-till-banner.webp';
  tillImage.alt = 'STERMONT ARCADE — BUY GOODS TILL NUMBER 7404546 — Simple • Transparent • Honest';
  tillImage.width = 1536; tillImage.height = 1207; tillImage.loading = 'lazy'; tillImage.decoding = 'async';
  till.appendChild(tillImage);
  root.appendChild(till);
}
/* @render-end */
const details = new Map(); // Cache product-detail requests by variant row ID; renderDetails() and renderPP() share this cache.
const staticDetails = new Map(); // Read-only details parsed from the published SEO page when the public live database read path is unavailable.
/* Read-only description fallback for opening a product from a card when the public live database read path is unavailable. The card's slug has a generated
   /p/<slug>.html page on GitHub Pages with the full buyer guide in .product-description > .pd-sec blocks; read the text from there. Nothing is written
   or redirected. Returns null (the normal "Could not load the details" + retry) when the page is missing or has no description. */
async function staticDetailsFor(rowId) {
  try {
    const p = PRODUCTS.find(x => x.sizes.some(s => s.rowId === rowId));
    const slug = p && p.slug;
    if (!slug || !/^[A-Za-z0-9._%~-]+$/.test(slug)) return null;
    const res = await fetch('/p/' + encodeURIComponent(slug) + '.html', { cache: 'no-cache' });
    if (!res.ok) return null;
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const sections = [...doc.querySelectorAll('.product-description .pd-sec')].map(sec => {
      const heading = sec.querySelector('h3')?.textContent.trim() || '';
      const lines = [...sec.querySelectorAll('p,li')].map(n => n.textContent.trim()).filter(Boolean);
      return [heading, ...lines].filter(Boolean).join('\n');
    }).filter(Boolean);
    if (!sections.length) return null;
    return { description: sections.join('\n\n'), unit: null, stock: /InStock/.test(html) ? 1000 : 0, low_at: 5, slug, images: [], product_code: '' };
  } catch (e) { return null; }
}
const detailsFor = rowId => {
  if (staticDetails.has(rowId)) return Promise.resolve(staticDetails.get(rowId));
  if (!details.has(rowId)) details.set(rowId, api(`storefront_products?id=eq.${encodeURIComponent(rowId)}&select=description,unit,stock,low_at,slug,images,product_code`).then(r => r[0] || null).catch(() => null).then(d => d || staticDetailsFor(rowId)).then(d => { if (!d) details.delete(rowId); return d; }));
  return details.get(rowId);
};
async function renderDetails(rowId) {
  const box = $('#qb-details'); if (!box) return;                  // an older cached index.html has no details block: leave the sheet as it was
  box.hidden = false;
  $('#qb-meta').textContent = ''; $('#qb-desc').textContent = 'Loading details\u2026'; $('#qb-photos').innerHTML = ''; $('#qb-page').hidden = true;
  const d = await detailsFor(rowId);
  if (!qb.p || sizeOf(qb.p, qb.size).rowId !== rowId) return;          // another size or product was chosen meanwhile
  if (!d) { $('#qb-desc').innerHTML = 'Could not load the details. <button class="underline text-brand" data-retry-details>Try again</button>'; return; }
  const inStock = Number(d.stock) > 0;
  $('#qb-meta').textContent = [d.product_code ? 'Product code: ' + d.product_code : '', d.unit ? 'Unit: ' + d.unit : '', inStock ? 'In stock' : 'Out of stock'].filter(Boolean).join(' \u00b7 ');
  renderProductDescription('#qb-desc', d.description || '');
  const imgs = (d.images || []).filter(Boolean);
  $('#qb-photos').innerHTML = imgs.length > 1 ? imgs.map(u => `<button class="shrink-0" data-photo="${esc(u)}" aria-label="Show photo" style="width:56px;height:56px;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;background:#fff">${thumb({ img: u, emoji: qb.p.emoji })}</button>`).join('') : '';
  if (d.slug) { $('#qb-page').href = (window.shellProductLink || (s => '/p/' + encodeURIComponent(s) + '.html'))(d.slug); $('#qb-page').hidden = false; }
}
document.addEventListener('click', e => {
  const ph = e.target.closest('[data-photo]');
  if (ph && qb.p) { $('#qb-img').innerHTML = thumb({ img: ph.dataset.photo, emoji: qb.p.emoji }); return; }
  if (e.target.closest('[data-retry-details]') && qb.p) { const id = sizeOf(qb.p, qb.size).rowId; renderDetails(id); }
});
/* ---------- 9b. Product page: the full product view, inside the shell (replaces the link to the old /p/ page) ----------
   It shares the selection (product, size, quantity) with the quick-buy sheet, so both always agree. Opening it pushes one history entry,
   so Back returns to the sheet / list the customer came from. The generated /p/<slug>.html pages stay as they are for Google. */
const pp = { img: '' };
async function renderPP() {
  const p = qb.p; if (!p) return;
  const sz = sizeOf(p, qb.size), off = sz.old ? Math.round((1 - sz.price / sz.old) * 100) : 0, rowId = sz.rowId;
  $('#pp-title').textContent = p.name; $('#pp-name').textContent = p.name;
  $('#pp-add').textContent = editingCartKey ? 'Update cart item' : 'Add to cart';
  $('#pp-buy').hidden = !!editingCartKey;
  $('#pp-img').style.background = '#fff'; $('#pp-img').innerHTML = thumb({ img: pp.img || p.img, emoji: p.emoji }, true, true);
  $('#pp-price').textContent = 'KSh ' + fmt(sz.price); $('#pp-old').textContent = sz.old ? 'KSh ' + fmt(sz.old) : ''; $('#pp-off').textContent = off ? '-' + off + '%' : '';
  $('#pp-qty').textContent = qb.qty;
  $('#pp-sizes').hidden = p.sizes.length <= 1;
  $('#pp-sizes').innerHTML = packOptions(p.sizes, qb.size, 'data-pp-size');
  const rel = PRODUCTS.filter(x => x.cat === p.cat && x.id !== p.id).sort((a, b) => (b.sub === p.sub) - (a.sub === p.sub)).slice(0, 4);
  $('#pp-related-wrap').hidden = !rel.length;
  $('#pp-related').innerHTML = rel.map(x => `<button class="tap" data-pp-open="${esc(x.id)}" style="flex:none;width:112px;text-align:left"><span class="grid place-items-center overflow-hidden rounded-lg text-3xl" style="width:112px;height:112px;background:#fff;border:1px solid #e5e7eb">${thumb(x)}</span><span class="line-clamp-1 text-xs" style="display:block;margin-top:4px">${esc(x.name)}</span><span class="text-xs font-bold text-sale">KSh ${fmt(x.price)}</span></button>`).join('');
  $('#pp-desc').textContent = 'Loading details\u2026'; $('#pp-meta').textContent = ''; $('#pp-photos').innerHTML = '';
  const d = await detailsFor(rowId);
  if (!qb.p || sizeOf(qb.p, qb.size).rowId !== rowId) return;
  if (!d) { $('#pp-desc').innerHTML = 'Could not load the details. <button class="underline text-brand" data-pp-retry>Try again</button>'; return; }
  const inStock = Number(d.stock) > 0;
  $('#pp-meta').textContent = [d.product_code ? 'Product code: ' + d.product_code : '', d.unit ? 'Unit: ' + d.unit : '', inStock ? 'In stock' : 'Out of stock'].filter(Boolean).join(' \u00b7 ');
  renderProductDescription('#pp-desc', d.description || '');
  const imgs = (d.images || []).filter(Boolean);
  if (!pp.img && imgs[0]) $('#pp-img').innerHTML = thumb({ img: imgs[0], emoji: p.emoji }, true, true);
  $('#pp-photos').innerHTML = imgs.length > 1 ? imgs.map(u => `<button class="shrink-0" data-pp-photo="${esc(u)}" aria-label="Show photo" style="width:56px;height:56px;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;background:#fff">${thumb({ img: u, emoji: p.emoji })}</button>`).join('') : '';
}
function openProductPage() { if (!qb.p) return; editingCartKey = ''; pp.img = ''; renderPP(); $('#pp-body').scrollTop = 0; openOverlay('page-product'); }
$('#qb-page').addEventListener('click', e => { e.preventDefault(); openProductPage(); });   // the href stays as a fallback (new tab / no script)
document.addEventListener('click', e => {
  const t = e.target; let el;
  if ((el = t.closest('[data-pp-size]'))) { qb.size = el.dataset.ppSize; pp.img = ''; renderPP(); renderQB(); return; }
  if ((el = t.closest('[data-pp-photo]'))) { pp.img = el.dataset.ppPhoto; $('#pp-img').innerHTML = thumb({ img: pp.img, emoji: qb.p.emoji }, true, true); return; }
  if ((el = t.closest('[data-pp-open]'))) { const x = PRODUCTS.find(y => y.id === el.dataset.ppOpen); if (!x) return; editingCartKey = ''; qb.p = x; qb.size = x.sizes[0].label; qb.qty = 1; qb.shown = ''; pp.img = ''; renderPP(); renderQB(); $('#pp-body').scrollTop = 0; return; }
  if (t.closest('[data-pp-retry]')) return renderPP();
  if (t.closest('[data-pp-cart]')) return closeAllThen(() => goTab('cart'));
});
/* Share links always open the customer-facing mobile shell route. The static /p/<slug>.html
   documents remain independently published and self-canonical for search engines. */
$('#pp-share').addEventListener('click', async () => {
  if (!qb.p) return;
  // Social previews are read from the static product document's server-rendered Open Graph tags.
  // Share the canonical /p/ URL, never the JavaScript-only homepage query route.
  const shareSlug = qb.p.slug || qb.p.id;
  const url = location.origin + '/p/' + encodeURIComponent(shareSlug) + '.html', title = qb.p.name + ' | Stermont Arcade';
  try { if (navigator.share) { await navigator.share({ title, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch (e) { toast(url); }
});
$('#pp-plus').addEventListener('click', () => { qb.qty = Math.min(99, qb.qty + 1); renderPP(); renderQB(); });
$('#pp-minus').addEventListener('click', () => { qb.qty = Math.max(1, qb.qty - 1); renderPP(); renderQB(); });
function updateCartLine() {
  if (!editingCartKey || !qb.p) return false;
  const sz = sizeOf(qb.p, qb.size), nextKey = qb.p.id + '|' + sz.label;
  const current = store.get().cart.map(i => ({ ...i }));
  const old = current.find(i => i.key === editingCartKey);
  if (!old) { editingCartKey = ''; toast('That cart item is no longer available'); return false; }
  const qty = old.qty;
  const next = current.filter(i => i.key !== editingCartKey && i.key !== nextKey);
  const same = current.find(i => i.key === nextKey && i.key !== editingCartKey);
  if (same) next.push({ ...same, qty: Math.min(99, same.qty + qty) });
  else next.push({ key: nextKey, id: qb.p.id, rowId: sz.rowId, name: qb.p.name, size: sz.label, qty, price: sz.price, img: qb.p.img, emoji: qb.p.emoji, bg: qb.p.bg });
  store.set({ cart: next });
  editingCartKey = '';
  toast('Cart item updated');
  // Let goTab close the product overlay and switch tabs in one history transition.
  // Calling closeTop first races a second history traversal and can leave the customer on the product page.
  goTab('cart');
  return true;
}
$('#pp-add').addEventListener('click', () => { if (editingCartKey) { updateCartLine(); return; } addToCart(qb.p, qb.size, qb.qty); toast('Added to cart'); });
$('#pp-buy').addEventListener('click', () => { addToCart(qb.p, qb.size, qb.qty); closeAllThen(() => goTab('cart')); });

function openQuickBuy(id) {
  const p = feed.items.get(id); if (!p) return;
  editingCartKey = '';
  qb.p = p; qb.size = p.sizes[0].label; qb.qty = 1; qb.shown = ''; renderQB(); openOverlay('sheet-quickbuy');
}
/* Tapping a product card opens the FULL product page straight away (owner 2026-11-22: "when I click on a product let it open all the details straight away"),
   instead of the small quick-buy sheet. Same selection state as the sheet, so the page behaves exactly as it did after "View full details"; Back returns to the list.
   The quick-buy sheet is still used by the "+" button on cards with several pack sizes (pick a size, then add) via openQuickBuy.
   To undo: make the card branch in section 11 call openQuickBuy(el.dataset.id) again. */
function openProductDirect(id) {
  const p = feed.items.get(id); if (!p) return;
  editingCartKey = '';
  qb.p = p; qb.size = p.sizes[0].label; qb.qty = 1; qb.shown = '';
  renderQB(); openProductPage();
}
function openDeepLink(slug) {   // the full product page for a /?product=<slug> or direct /p/<slug>.html address
  const hit = x => x.slug === slug || x.id === slug || x.sizes.some(z => z.slug === slug || z.rowId === slug);   // /p/<id>.html pages are named by the row id, which differs from the slug on some products
  const p = PRODUCTS.find(hit);
  if (!p) { toast('That product is no longer available'); return; }
  // Keep the canonical static product URL as the history base. Opening the overlay pushes the same
  // address, so Back closes the overlay without changing the shareable URL or selected pack hash.
  let hashSize = '';
  try { hashSize = decodeURIComponent(location.hash.replace(/^#/, '')); } catch { hashSize = location.hash.replace(/^#/, ''); }
  const chosen = hashSize || slug;
  deepOpen = true;
  // Set the SEO URL from the requested deep-link slug before rendering the overlay.
  // This covers legacy ?product= links as well as direct /p/<slug>.html visits.
  const deepCanonical = new URL('/p/' + encodeURIComponent(PRODUCT_ROUTE_SLUG || slug) + '.html', location.origin).href;
  const deepCanonicalLink = document.querySelector('link[rel="canonical"]');
  const deepOgUrl = document.querySelector('meta[property="og:url"]');
  if (deepCanonicalLink) deepCanonicalLink.href = deepCanonical;
  if (deepOgUrl) deepOgUrl.content = deepCanonical;
  qb.p = p; qb.size = (p.sizes.find(z => z.slug === chosen || z.rowId === chosen) || p.sizes.find(z => z.slug === slug || z.rowId === slug) || p.sizes[0]).label; qb.qty = 1; qb.shown = '';
  renderQB(); openProductPage();
  uncoverDeep(250);   // after the product page has slid in
}
function uncoverDeep(wait) { setTimeout(() => document.documentElement.classList.remove('deep-open'), wait || 0); }   // remove the product-link spinner
/* FAST PATH for /?product=<slug> (owner 2026-11-08: the link must go straight to the product, not wait for the whole catalog).
   It reads only what that one product needs: its row, the other rows of its pack-size group, the (small) category list and product-names.json, in parallel with
   the full catalog that Home still loads in the background, and opens the product page as soon as they arrive. When the full catalog lands, the open page is
   refreshed (refreshDeep) so "More like this" fills in. If anything here fails or finds nothing (sold out, unknown slug), the normal path after the full catalog
   still runs, so the behaviour is never worse than before. To undo: delete this function and the call to it in section 11. */
async function openStaticProductFallback(slug) {
  // Published /p/ pages are generated from the catalogue and remain available on GitHub Pages
  // if the public live database read path is unavailable. Treat them as read-only;
  // this fetch hydrates the in-app view without redirecting or modifying the canonical SEO document.
  const early = window.__stmDeepFetch; window.__stmDeepFetch = null;   // started by the inline script in index.html; a response body can be read once
  const response = await ((early && early.slug === slug && early.response) || fetch('/p/' + encodeURIComponent(slug) + '.html', { cache: 'no-cache' }));
  if (!response.ok) throw new Error('Published product page returned HTTP ' + response.status);
  const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
  let product = null, breadcrumb = null;
  for (const node of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const data = JSON.parse(node.textContent || 'null');
      for (const item of (Array.isArray(data) ? data : [data])) {
        const types = Array.isArray(item && item['@type']) ? item['@type'] : [item && item['@type']];
        if (!product && types.includes('Product')) product = item;
        if (!product && types.includes('ProductGroup') && Array.isArray(item.hasVariant)) {   // pack-size pages: use the size this address names
          const url = v => String((Array.isArray(v.offers) ? v.offers[0] : v.offers || {}).url || '').split(/[?#]/)[0];
          product = item.hasVariant.find(v => url(v).endsWith('/' + slug + '.html') || url(v).endsWith('=' + slug)) || item.hasVariant[0];
        }
        if (!breadcrumb && types.includes('BreadcrumbList')) breadcrumb = item;
      }
    } catch {}
  }
  const offer = Array.isArray(product && product.offers) ? product.offers[0] : product && product.offers;
  const price = Number(offer && offer.price);
  if (!product || !product.name || !(price > 0)) throw new Error('Published page has no usable Product schema');
  const id = doc.querySelector('meta[name="stm-id"]')?.content || slug;
  const photos = [...new Set((Array.isArray(product.image) ? product.image : [product.image]).filter(x => typeof x === 'string' && x.trim()))];
  const crumbs = breadcrumb && Array.isArray(breadcrumb.itemListElement) ? breadcrumb.itemListElement : [];
  const crumbData = crumbs.map(x => ({ name: x.name || (x.item && x.item.name) || '', url: typeof x.item === 'string' ? x.item : (x.item && (x.item['@id'] || x.item.url)) || '' }));
  const category = crumbData.find(x => /\/c\//.test(x.url));
  const categorySlug = category ? (category.url.match(/\/c\/([^/?#]+)\.html/i) || [])[1] : 'others';
  const descriptionRoot = doc.querySelector('.product-description');
  const sections = descriptionRoot ? [...descriptionRoot.querySelectorAll('.pd-sec')].map(section => {
    const heading = section.querySelector('h3')?.textContent.trim() || '';
    const lines = [...section.querySelectorAll('p,li')].map(node => node.textContent.trim()).filter(Boolean);
    return [heading, ...lines].filter(Boolean).join('\n');
  }).filter(Boolean) : [];
  const description = sections.join('\n\n') || product.description || '';
  const stock = String(offer && offer.availability || '').includes('InStock') ? 1000 : 0;
  const code = product.sku || doc.querySelector('[data-pack-code]')?.textContent.trim() || '';
  const unit = doc.querySelector('[data-pack-unit]')?.textContent.trim() || null;
  staticDetails.set(id, { description, unit, stock, low_at: 5, slug: id, images: photos, product_code: code });
  const label = doc.querySelector('[data-pack-label]')?.textContent.trim() || 'Standard';
  const p = { id, slug, cat: categorySlug || 'others', catName: category?.name || 'Products', sub: crumbData.length > 3 ? crumbData[crumbData.length - 2].name : '',
    name: product.name, img: photos[0] || '', photos, emoji: '🛍️', bg: BGS[hashStr(id) % BGS.length], price, old: 0,
    sizes: [{ rowId: id, slug, label, price, old: 0 }], featured: false, rating: 0, reviews: 0 };
  // 2026-12-11: pack pages carry every size in their `variants` list. Show them all straight away, so a pack
  // product never opens with only its first size when the live catalogue is slow or unreachable.
  try {
    const m = [...doc.querySelectorAll('script:not([src]):not([type])')].map(n => n.textContent || '').join('\n').match(/var variants=(\[[\s\S]*?\]);/);
    const packs = (m ? JSON.parse(m[1]) : []).filter(v => v && v.available && v.label && v.id && Number(v.price) > 0)
      .map(v => ({ rowId: v.id, slug: v.slug || v.id, label: String(v.label), price: Number(v.price), old: 0, code: v.code || '' })).sort((a, b) => a.price - b.price);
    if (packs.length > 1 && packs.some(z => z.rowId === id || z.slug === slug) && new Set(packs.map(z => z.label)).size === packs.length) {
      p.sizes = packs.map(({ code, ...z }) => z);
      packs.forEach(z => { if (!staticDetails.has(z.rowId)) staticDetails.set(z.rowId, { description, unit: z.label, stock, low_at: 5, slug: z.slug, images: photos, product_code: z.code }); });
    }
  } catch {}
  PRODUCTS = [p, ...PRODUCTS.filter(x => x.id !== id)];
  openDeepLink(slug);
}
async function quickDeepLink(slug) {
  if (!/^[A-Za-z0-9._%~-]+$/.test(slug)) return;
  // V7.2 / cache v53: render the already-published, same-origin product document first. Waiting for live database Auth,
  // category metadata and a live product lookup made a shared product link appear to hang on
  // slow mobile connections. The complete catalogue still loads in parallel and refreshDeep()
  // enriches this view when it is ready.
  try {
    await openStaticProductFallback(slug);
    return;
  } catch (staticError) {
    // A not-yet-generated page can still be opened from the live one-row live database lookup below.
  }
  try {
    const [cats, rows0] = await Promise.all([
      api(CAT_Q),
      api('storefront_products?or=(slug.eq.' + encodeURIComponent(slug) + ',id.eq.' + encodeURIComponent(slug) + ')&select=' + PRODUCT_COLS).then(r => r.map(withCover))
    ]);
    if (deepOpen || fullCatalog) return;
    if (!rows0.length) { toast('That product page is not published yet. Please try again shortly.'); return; }
    let rows = rows0; const g = rows0[0].variant_group;
    if (g) { rows = (await api('storefront_products?variant_group=eq.' + encodeURIComponent(g) + '&select=' + PRODUCT_COLS)).map(withCover); if (deepOpen || fullCatalog) return; }
    buildCatalog(rows, cats, {});
    if (!PRODUCTS.some(x => x.slug === slug || x.id === slug || x.sizes.some(z => z.slug === slug || z.rowId === slug))) { toast('That product is not available right now'); return; }
    openDeepLink(slug);
  } catch (e) {
    if (!deepOpen && !fullCatalog) toast('Product details are temporarily unavailable. Please try again shortly.');
  }
}
function refreshDeep() {   // the full catalog is in: swap in the full product entry and redraw the open product page (related products, any size changes)
  if (!qb.p) return;
  const f = PRODUCTS.find(x => x.id === qb.p.id); if (!f) return;
  qb.p = f; if (!f.sizes.some(s => s.label === qb.size)) qb.size = f.sizes[0].label;
  if (stack.includes('page-product')) renderPP();
  renderQB();
}
function resolveCategoryRoute(slug, rows, topCategories) {
  const category = rows.find(x => x.slug === slug);
  if (!category) return null;
  const top = category.parent_id ? rows.find(x => x.id === category.parent_id) : category;
  const parent = top && topCategories.find(x => x.id === top.slug);
  if (!parent) return null;
  return { chip: parent.id, sub: category.parent_id ? category.name : '' };
}
function openCatLink(slug) {   // resolve the requested category slug directly; never silently degrade a child route to its parent
  const route = resolveCategoryRoute(slug, CATROWS, CATS);
  if (!route) { toast('That category is no longer available'); return; }
  selectCategory(route.chip, route.sub);
  window.__STM_CATEGORY_ROUTE_READY = true;
}
$('#qb-sizes').addEventListener('click', e => { const b = e.target.closest('[data-size]'); if (b) { qb.size = b.dataset.size; renderQB(); } });
$('#qb-plus').addEventListener('click', () => { qb.qty = Math.min(99, qb.qty + 1); renderQB(); });
$('#qb-minus').addEventListener('click', () => { qb.qty = Math.max(1, qb.qty - 1); renderQB(); });
function addToCart(p, size, qty) {
  const sz = sizeOf(p, size), key = p.id + '|' + sz.label, cart = store.get().cart.map(i => ({ ...i })), hit = cart.find(i => i.key === key);
  if (hit) hit.qty += qty; else cart.push({ key, id: p.id, rowId: sz.rowId, name: p.name, size: sz.label, qty, price: sz.price, img: p.img, emoji: p.emoji, bg: p.bg });
  store.set({ cart });
  if (window.STMAnalytics) window.STMAnalytics.track('add_to_cart', {
    currency: 'KES', value: Number(sz.price) * Number(qty),
    items: [{ item_id: String(sz.rowId || p.id), item_name: p.name, item_variant: sz.label, price: Number(sz.price), quantity: Number(qty) }]
  });
}
$('#qb-add').addEventListener('click', () => { addToCart(qb.p, qb.size, qb.qty); toast('Added to cart'); closeTop(); });
$('#qb-buy').addEventListener('click', () => { addToCart(qb.p, qb.size, qb.qty); goTab('cart'); });

/* ---------- 10. Cart view ---------- */
store.subscribe(s => {
  const n = cartCount(s);
  $('#cart-title-count').textContent = n ? `(${n})` : '';
  $('#cart-empty').hidden = n > 0; $('#cart-total-bar').hidden = n === 0; $('#share-cart').hidden = n === 0;
  $('#cart-total').textContent = 'KSh ' + fmt(cartTotal(s));
  $('#cart-list').innerHTML = s.cart.map(i => `<li class="flex gap-3 bg-white rounded-lg p-2 shadow-card">
    <div class="w-20 h-20 rounded-lg shrink-0 grid place-items-center text-4xl" style="background:${i.bg};overflow:hidden">${thumb(i)}</div>
    <div class="flex-1 min-w-0 flex flex-col justify-between">
      <button type="button" class="text-left" data-edit="${esc(i.key)}" aria-label="Change pack size for ${esc(i.name)}"><p class="text-xs line-clamp-2 font-semibold">${esc(i.name)}</p><p class="text-2xs text-brand underline">${esc(i.size)} · Change pack size</p></button>
      <div class="flex items-center justify-between"><span class="text-sale font-bold">KSh ${fmt(i.price)}</span>
        <span class="flex items-center gap-2">
          <button class="icon-btn bg-gray-100 !w-7 !h-7" data-qty="${esc(i.key)}" data-d="-1" aria-label="Less"><svg class="w-3.5 h-3.5"><use href="#i-minus"/></svg></button>
          <span class="w-5 text-center text-sm font-semibold">${i.qty}</span>
          <button class="icon-btn bg-gray-100 !w-7 !h-7" data-qty="${esc(i.key)}" data-d="1" aria-label="More"><svg class="w-3.5 h-3.5"><use href="#i-plus"/></svg></button>
        </span></div>
      <button class="text-xs text-red-600 underline self-start mt-1" data-remove="${esc(i.key)}" aria-label="Remove ${esc(i.name)} from cart">Remove</button>
    </div></li>`).join('');
});
$('#cart-list').addEventListener('click', e => {
  const edit = e.target.closest('[data-edit]');
  if (edit) {
    const item = store.get().cart.find(i => i.key === edit.dataset.edit);
    const p = item && PRODUCTS.find(x => x.id === item.id);
    if (!item || !p) { toast('Product details are unavailable. Please refresh and try again.'); return; }
    editingCartKey = item.key; qb.p = p; qb.size = item.size; qb.qty = item.qty; qb.shown = ''; pp.img = '';
    renderQB(); renderPP(); $('#pp-body').scrollTop = 0; openOverlay('page-product');
    return;
  }
  const remove = e.target.closest('[data-remove]');
  if (remove) {
    const cart = store.get().cart.filter(i => i.key !== remove.dataset.remove);
    store.set({ cart });
    toast('Product removed from cart');
    return;
  }
  const b = e.target.closest('[data-qty]'); if (!b) return;
  const cart = store.get().cart.map(i => i.key === b.dataset.qty ? { ...i, qty: i.qty + +b.dataset.d } : i).filter(i => i.qty > 0);
  store.set({ cart });
});
/* Checkout: the shop's own checkout (M-Pesa, delivery fees, order e-mails) lives on /checkout.html. The cart lines are handed over
   under `stm_handoff`; that page adds them through its STM.add once its product cards exist, then opens its cart. */
$('#checkout').addEventListener('click', () => {
  const cart = store.get().cart || [];
  if (!cart.length) {
    // Never let an earlier checkout handoff resurrect products after the cart was emptied.
    try { localStorage.removeItem('stm_handoff'); } catch {}
    toast('Your cart is empty. Add an item before checkout.');
    return;
  }
  const handoff = cart.filter(i => i && typeof i.rowId === 'string' && Number(i.qty) > 0)
    .map(i => ({ rowId: i.rowId, qty: Number(i.qty), price: Number(i.price) || 0, name: String(i.name || ''), size: String(i.size || '') }));
  if (!handoff.length) {
    try { localStorage.removeItem('stm_handoff'); } catch {}
    toast('Your cart is empty. Add an item before checkout.');
    return;
  }
  try {
    localStorage.setItem('stm_handoff', JSON.stringify(handoff));
    localStorage.setItem('stm_handoff_at', String(Date.now()));
  } catch {
    try { localStorage.removeItem('stm_handoff'); localStorage.removeItem('stm_handoff_at'); } catch {}
    toast('Could not start checkout. Please allow site storage and try again.'); return;
  }
  openCheckout();   // the shell cart stays until the order is finished (checkout.html clears it) so a cancelled checkout loses nothing
});
/* The checkout opens in a full-screen layer INSIDE the shell (same-origin frame), so the customer never leaves the shell and no page redirect happens.
   checkout.html tells us it was closed with postMessage({ stmCheckout: 'closed' }); the device Back button closes it too (history entry below). */
let coFrame = null;
function openCheckout() {
  if (coFrame) return;
  const cartForAnalytics = store.get().cart || [];
  if (cartForAnalytics.length && window.STMAnalytics) {
    const items = cartForAnalytics.map(i => ({ item_id: String(i.rowId || i.id), item_name: i.name, item_variant: i.size, price: Number(i.price) || 0, quantity: Number(i.qty) || 1 }));
    window.STMAnalytics.track('begin_checkout', { currency: 'KES', value: items.reduce((sum, i) => sum + i.price * i.quantity, 0), items });
  }
  const f = document.createElement('iframe');
  f.id = 'checkout-frame'; f.title = 'Checkout'; f.src = '/checkout.html?checkout=1';
  f.setAttribute('allow', 'payment');
  f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:90;background:#fff';
  document.body.appendChild(f); coFrame = f;
  document.body.classList.add('no-scroll');
  history.pushState({ tab: store.get().tab, stack: [...stack], checkout: 1 }, '');
}
function closeCheckout(fromHistory) {
  if (!coFrame) return;
  coFrame.remove(); coFrame = null;
  document.body.classList.toggle('no-scroll', stack.length > 0);
  store.set({ cart: ls.get('cart', []).filter(i => i.rowId) });   // the checkout clears shell.cart once the order is finished; show what is left
  if (!fromHistory && history.state && history.state.checkout) history.back();
}
window.addEventListener('message', e => {
  if (e.origin !== location.origin || !coFrame || e.source !== coFrame.contentWindow) return;
  if (e.data && e.data.stmCheckout === 'closed') closeCheckout(false);
});

/* Share cart link: the address carries the cart lines, so whoever opens it lands on the Cart tab with the same items. */
$('#share-cart').addEventListener('click', async () => {
  const cart = store.get().cart; if (!cart.length) return;
  const url = 'https://stermontarcade.co.ke/?cart=' + cart.map(i => encodeURIComponent(i.rowId) + ':' + i.qty).join(',');
  try { if (navigator.share) { await navigator.share({ title: 'My Stermont Arcade cart', text: 'My cart on Stermont Arcade:', url }); return; } }
  catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Cart link copied'); } catch { window.prompt('Copy your cart link:', url); }
});
function applySharedCart(lines) {   // idempotent: a line already in the cart gets the shared quantity instead of adding to it, so opening the link twice does not double anything
  const cart = store.get().cart.map(i => ({ ...i })); let added = 0, missing = 0;
  lines.forEach(l => {
    const p = PRODUCTS.find(x => x.sizes.some(z => z.rowId === l.rowId));
    if (!p) { missing++; return; }   // sold out or removed since the link was made
    const sz = p.sizes.find(z => z.rowId === l.rowId), key = p.id + '|' + sz.label, hit = cart.find(i => i.key === key);
    if (hit) hit.qty = l.qty; else cart.push({ key, id: p.id, rowId: sz.rowId, name: p.name, size: sz.label, qty: l.qty, price: sz.price, img: p.img, emoji: p.emoji, bg: p.bg });
    added++;
  });
  store.set({ cart });
  try { sessionStorage.removeItem('shell.pendingCart'); } catch {}
  toast(missing ? (added ? 'Some items are no longer available' : 'Those items are no longer available') : 'Cart opened from shared link');
}

/* ---------- 11. Wiring ---------- */
let toastTimer;
function toast(msg) {
  uncoverDeep();   // a message (e.g. product unavailable) must never stay hidden behind the spinner
  const t = $('#toast'); t.textContent = msg; t.style.opacity = 1;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.style.opacity = 0, 1600);
}
document.addEventListener('click', e => {
  const t = e.target;
  let el;
  if ((el = t.closest('[data-home]'))) { e.preventDefault(); return goHome(); }
  if ((el = t.closest('[data-tab]'))) return goTab(el.dataset.tab);
  if ((el = t.closest('[data-open]'))) { opener = el; if (el.dataset.open === 'sheet-filters') { draftSort = store.get().filters.sort; syncFilterUI(); } return openOverlay(el.dataset.open); }
  if ((el = t.closest('[data-close]'))) return closeTop();
  if ((el = t.closest('[data-add]'))) { const p = feed.items.get(el.dataset.add); if (p) { if (p.sizes.length > 1) openQuickBuy(p.id); else { addToCart(p, p.sizes[0].label, 1); toast('Added to cart'); } } return; }   // several pack sizes: pick the size first
  if (t.closest('[data-retry]')) return refreshGrid();
  if (t.closest('[data-retry-deals]')) return renderDeals();
  if ((el = t.closest('#chips [data-chip]'))) return selectCategory(el.dataset.chip);
  if ((el = t.closest('[data-side]'))) { sideCat = el.dataset.side; return renderCategoriesView(); }
  if ((el = t.closest('[data-cat-all]'))) return selectCategory(el.dataset.catAll);
  if ((el = t.closest('[data-cat]'))) return selectCategory(el.dataset.cat, el.dataset.sub);
  if ((el = t.closest('[data-drawer-cat]'))) { const id = el.dataset.drawerCat; return closeAllThen(() => selectCategory(id)); }
  if ((el = t.closest('.card[data-id]'))) return openProductDirect(el.dataset.id);   // a tap on the card opens the full product page (see openProductDirect)
});
document.addEventListener('error', e => {
  const img = e.target;
  if (!img || img.tagName !== 'IMG' || !img.hasAttribute('data-fallbacks')) return;
  let next = [];
  try { next = JSON.parse(img.dataset.fallbacks || '[]'); } catch {}
  const candidate = next.shift();
  if (candidate) {
    img.dataset.fallbacks = JSON.stringify(next);
    img.src = candidate;
    return;
  }
  const unavailable = document.createElement('span');
  unavailable.className = 'photo-unavailable';
  unavailable.setAttribute('role', 'img');
  unavailable.setAttribute('aria-label', 'Product photo unavailable');
  unavailable.style.cssText = 'display:grid;place-items:center;width:100%;height:100%;padding:8px;color:#64748b;background:#f8fafc;font:12px/1.4 system-ui;text-align:center';
  unavailable.textContent = 'Photo unavailable';
  img.replaceWith(unavailable);
}, true); // try genuine gallery photos in order; never substitute an emoji for a product image
$('#search-form').addEventListener('submit', e => {
  e.preventDefault(); $('#search').blur();
  store.set({ q: $('#search').value.trim(), chip: 'all', sub: '' });
  if (store.get().tab !== 'home') goTab('home');
  refreshGrid();
});
/* Category link: the share button next to the grid title gives out the open category's own clean address (/c/<slug>.html), the same address the address bar shows.
   It is only visible inside a category (syncProductMeta). A phone that opens the link lands in this same category in the shell. */
$('#cat-share')?.addEventListener('click', async () => {
  const u = catUrl(); if (u === '/') return;
  const url = location.origin + u, title = document.title;
  try { if (navigator.share) { await navigator.share({ title, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Category link copied'); } catch (e) { toast(url); }
});

if (Q_DEEP && !DEEP && !CAT_DEEP) { store.set({ q: Q_DEEP }); $('#search').value = Q_DEEP; }   // a search typed on a static page
const RESTORE_CAT = !DEEP && !CAT_DEEP && !Q_DEEP && !CART_DEEP.length && SAVED_CAT;   // a reload keeps the chosen category (checked against the live categories once they load)
if (RESTORE_CAT) store.set({ chip: SAVED_CAT.chip, sub: SAVED_CAT.sub });
const loadFullCatalog = () => loadCatalog().then(() => {
  // A direct product page already has its own published data and opens from that page first.
  // Populate the background Home grid only after the product is visible.
  if (DEEP) refreshGrid();
  if (RESTORE_CAT) {
    const t = CATS.find(c => c.id === store.get().chip);
    if (!t) { store.set({ chip: 'all', sub: '' }); refreshGrid(); }
    else {
      if (store.get().sub && !t.subs.includes(store.get().sub)) store.set({ sub: '' });
      $('#grid-title').textContent = store.get().sub || t.name;
      refreshGrid();
    }
  }
  renderChips(); renderCategoriesView(); renderDrawer(); syncDealsBadge(); syncProductMeta();
  if (CART_DEEP.length) applySharedCart(CART_DEEP);
  if (DEEP) { if (deepOpen) refreshDeep(); else openDeepLink(DEEP); }
  else if (CAT_DEEP) openCatLink(CAT_DEEP);
}).catch(e => {
  console.error('Storefront catalogue failed to load:', e);
  if (CAT_DEEP && typeof window.__STM_CATEGORY_ROUTE_FALLBACK === 'function') window.__STM_CATEGORY_ROUTE_FALLBACK();
}); // Never silently leave a category deep link unresponsive.

if (DEEP) {
  // The published /p/ page is enough to show the product and accept an order. Do not fetch and
  // build all 764+ catalogue rows until the product view has opened and had time to paint.
  quickDeepLink(DEEP).finally(() => setTimeout(loadFullCatalog, 1500));
} else {
  loadFullCatalog();
}
syncFilterUI();
if (!DEEP) refreshGrid();
if (START_TAB !== 'home') showTab(START_TAB);
if (CART_DEEP.length) toast('Loading shared cart...');
})();
// V8 product-image display fix: full product-detail photos retain natural proportions; grid thumbnails stay contained (2026-12-18).
