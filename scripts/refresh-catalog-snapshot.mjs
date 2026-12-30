// Version 8 catalogue snapshot refresh after Horiver Blue Wetstick listing completion (2026-12-26); snapshot logic unchanged.
// Version 8 catalog snapshot refresh for five-category batch 2026-12-26-3; snapshot logic unchanged.
// Version 8 catalog snapshot refresh after publishing Emerald 200SL, Lexus 247SC and Kilatix Dual Action (2026-12-22); no snapshot logic changed.
// Version 8 catalogue snapshot refresh trigger after Campostella 330 SC 25 ml publication (2026-12-22); no snapshot logic changed.
// V8 snapshot refresh after redirecting exact Mortein Doom LED and Moskill vaporizer duplicate slugs (2026-12-18).
// V8 snapshot refresh after consolidating duplicate Bolt Original 280ml and 400ml pack URLs (2026-12-18).
// V8 snapshot refresh after consolidating duplicate Bolt Original 400ml pack URL (2026-12-18).
// V8 snapshot refresh includes pack-specific Tajiri 720 WP SEO metadata (2026-12-18).
// Version 8 catalogue snapshot refresh requested after publishing Apron Star 42 WS, Tajiri 720 WP and Victory 72 WP (2026-12-18).
// Version 8 snapshot refresh requested 2026-12-18 after duplicate redirects and variant-group normalization; Supabase primary, Aiven mirror, Neon recovery-only.
// Version 8 snapshot refresh requested 2026-12-18 after publishing Buffalo 100 OD, Saf T Side 800 EC, Betacyde 25 EC 50 ml, and NeemAzal 1.2EC 5 L; Supabase primary, Aiven fallback, Neon recovery-only.
// Version 8 snapshot refresh requested 2026-12-18 after publishing the 10-product pest-control batch; Supabase primary, Aiven fallback, Neon recovery-only.
// Stermont Arcade - refresh catalog-snapshot.json from the active provider.
// Provider order: Supabase primary, Aiven immediate read-only fallback, Neon recovery-only.
// Validate catalogue volume and Belt 480 SC before accepting any provider snapshot.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';

const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://wuuufrmsngawrmgxzlfm.supabase.co').replace(/\/$/, '');
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const NEON_URL = process.env.NEON_DATABASE_URL;
const AIVEN_READ_GATEWAY = 'https://stermont-aiven-read-gateway.stermontarcade.workers.dev/rest/v1/';
const MIN_PRODUCTS = Number(process.env.MIN_PRODUCTS) || 500;
const MIN_CATEGORIES = Number(process.env.MIN_CATEGORIES) || 20;
const FILE = 'catalog-snapshot.json';
const PRODUCT_SELECT = 'id,slug,name,category_id,price,old_price,stock,featured,images,unit,variant_group,variant_label';
const CATEGORY_SELECT = 'id,name,slug,parent_id,sort_order,is_promo';

async function readSupabase(path, label) {
  const rows = [];
  for (let offset = 0; ; offset += 1000) {
    const url = new URL('/rest/v1/' + path, SUPABASE_URL);
    url.searchParams.set('limit', '1000');
    url.searchParams.set('offset', String(offset));
    const response = await fetch(url, { headers: {
      apikey: SUPABASE_KEY,
      Authorization: 'Bearer ' + SUPABASE_KEY,
      Accept: 'application/json'
    }});
    if (!response.ok) throw new Error(`Supabase ${label} HTTP ${response.status}: ${(await response.text()).slice(0, 500)}`);
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error(`Supabase ${label} returned a non-array response`);
    rows.push(...batch);
    if (batch.length < 1000) break;
  }
  return rows;
}

async function fromNeon() {
  if (!NEON_URL) throw new Error('NEON_DATABASE_URL is not set');
  const { neon } = await import('@neondatabase/serverless');
  const db = neon(NEON_URL);
  const [products, categories] = await Promise.all([
    db`SELECT id, slug, name, category_id, price, old_price, stock, featured, images, unit, variant_group, variant_label FROM public.storefront_products ORDER BY id ASC`,
    db`SELECT id, name, slug, parent_id, sort_order, is_promo FROM public.categories WHERE active = true ORDER BY sort_order ASC, name ASC`
  ]);
  return { products, categories, source: 'Neon primary' };
}

async function fromSupabase() {
  if (!SUPABASE_KEY) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
  const [products, categories] = await Promise.all([
    readSupabase('storefront_products?select=' + PRODUCT_SELECT + '&order=id.asc', 'products'),
    readSupabase('categories?select=' + CATEGORY_SELECT + '&active=eq.true&order=sort_order.asc,name.asc', 'categories')
  ]);
  return { products, categories, source: 'Supabase' };
}


async function readAiven(path, label) {
  const rows = [];
  for (let offset = 0; ; offset += 1000) {
    const url = new URL(AIVEN_READ_GATEWAY + path);
    url.searchParams.set('limit', '1000');
    url.searchParams.set('offset', String(offset));
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`Aiven ${label} HTTP ${response.status}: ${(await response.text()).slice(0, 500)}`);
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error(`Aiven ${label} returned a non-array response`);
    rows.push(...batch);
    if (batch.length < 1000) break;
  }
  return rows;
}

async function fromAiven() {
  const [products, categories] = await Promise.all([
    readAiven('storefront_products?select=' + PRODUCT_SELECT + '&order=id.asc', 'products'),
    readAiven('categories?select=' + CATEGORY_SELECT + '&active=eq.true&order=sort_order.asc,name.asc', 'categories')
  ]);
  return { products, categories, source: 'Aiven fallback' };
}

const providers = [fromSupabase, fromAiven, fromNeon];
const failures = [];
let data;
for (const load of providers) {
  try {
    const candidate = await load();
    if (candidate.products.length < MIN_PRODUCTS || candidate.categories.length < MIN_CATEGORIES) {
      throw new Error(`incomplete catalogue: ${candidate.products.length} products, ${candidate.categories.length} categories`);
    }
    if (!candidate.products.some(p => p.slug === 'belt-480-sc-insecticide-50ml')) {
      throw new Error('Belt 480 SC is missing from this provider');
    }
    data = candidate;
    break;
  } catch (error) {
    failures.push(error.message);
    console.warn('Catalogue provider failed validation; trying the next provider:', error.message);
  }
}
if (!data) {
  console.error('Refusing to write catalogue snapshot; all providers failed: ' + failures.join(' | '));
  process.exit(1);
}
const { products, categories, source } = data;
// A fresh-looking snapshot is not acceptable if active products are missing category links,
// or if the Cars for Sale department has silently lost its vehicle listings. The mobile shop
// reads this file first, so preserve the last good snapshot rather than publish a partial one.
const categoryIds = new Set(categories.map(c => c.id));
const uncategorized = products.filter(p => !p.category_id || !categoryIds.has(p.category_id));
if (uncategorized.length) {
  throw new Error(`Refusing to publish snapshot: ${uncategorized.length} active products have no valid active category.`);
}
const carsCategory = categories.find(c => c.slug === 'stermont-cars-for-sale');
if (!carsCategory) throw new Error('Refusing to publish snapshot: Cars for Sale category is missing.');
const cars = products.filter(p => p.category_id === carsCategory.id);
if (cars.length < 10) {
  throw new Error(`Refusing to publish snapshot: expected at least 10 Cars for Sale listings, found ${cars.length}.`);
}
const num = v => (v === null || v === undefined ? v : Number(v));
const out = {
  products: products.map(r => ({ ...r, price: num(r.price), old_price: num(r.old_price), stock: num(r.stock) })),
  categories
};
const next = JSON.stringify(out);
const prev = existsSync(FILE) ? readFileSync(FILE, 'utf8') : '';
if (prev.trim() === next.trim()) { console.log(`${FILE} is already up to date from ${source} (${products.length} products, ${categories.length} categories).`); process.exit(0); }
writeFileSync(FILE, next + '\n');
console.log(`Wrote ${FILE} from ${source}: ${products.length} products, ${categories.length} categories, ${(next.length / 1024).toFixed(0)} KB.`);

// Version 8 snapshot refresh requested after Supabase pest-control catalogue activation on 2026-12-18.
// Version 8 catalog snapshot refresh requested after Occasion Star 200SC pack variants were published to Supabase (2026-12-18).
// Version 8 snapshot refresh after restoring the original verified Bolt 100ml image in Supabase (2026-12-18).

// Version 8 snapshot refresh trigger after verified Supabase Evisect S 50 SP pack-family activation (2026-12-22); no snapshot logic changed.
// Version 8 catalogue snapshot refresh after all-category product batch 2026-12-26; no snapshot logic changed.
// Version 8 all-category product snapshot refresh for batch 2026-12-26-2; logic unchanged.
// Version 8 snapshot refresh trigger after publishing Vigo Brisk, Blend, Tariq and Kicks N variants on Supabase primary (2026-12-30).
// Version 8 snapshot refresh trigger after publishing five Buggies kids sneaker families on Supabase primary (2026-12-30 batch C).
