// Stermont Arcade - refresh catalog-snapshot.json from the active Supabase catalogue.
// The mobile shell reads this same-origin snapshot first; it must be refreshed from the same
// active catalogue used by Version 8 publishing, not a quota-blocked/stale Neon copy.
// Supabase is primary. Neon is an optional fallback only when Supabase credentials are absent.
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

async function fromNeon() {
  if (!NEON_URL) throw new Error('NEON_DATABASE_URL is not set');
  const { neon } = await import('@neondatabase/serverless');
  const db = neon(NEON_URL);
  const [products, categories] = await Promise.all([
    db`SELECT id, slug, name, category_id, price, old_price, stock, featured, images, unit, variant_group, variant_label FROM public.storefront_products ORDER BY id ASC`,
    db`SELECT id, name, slug, parent_id, sort_order, is_promo FROM public.categories WHERE active = true ORDER BY sort_order ASC, name ASC`
  ]);
  return { products, categories, source: 'Neon fallback' };
}

const providers = [fromSupabase, fromNeon, fromAiven];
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
