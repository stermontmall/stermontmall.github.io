// Refresh the public storefront snapshot with Neon primary, Supabase mirror fallback.
// The committed snapshot is the final fallback; it is never overwritten by stale fallback data.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { queryWithFailover } from './query-with-failover.mjs';

const url = process.env.NEON_DATABASE_URL;
const MIN_PRODUCTS = Number(process.env.MIN_PRODUCTS) || 500;
const MIN_CATEGORIES = Number(process.env.MIN_CATEGORIES) || 20;
const FILE = 'catalog-snapshot.json';
const SUPABASE_REST = 'https://wuuufrmsngawrmgxzlfm.supabase.co/rest/v1/';
const appSource = readFileSync('mobile-shell/app.js', 'utf8');
const anonMatch = appSource.match(/const SUPABASE_ANON_KEY\s*=\s*'([^']+)'/);
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || anonMatch?.[1];
if (!SUPABASE_ANON_KEY) throw new Error('Public Supabase anon key is not available');

async function supabaseRows(path) {
  const rows = [];
  for (let offset = 0; ; offset += 1000) {
    const response = await fetch(SUPABASE_REST + path + (path.includes('?') ? '&' : '?') + 'limit=1000&offset=' + offset, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY, accept: 'application/json' },
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) {
      const error = new Error('Supabase HTTP ' + response.status + ': ' + (await response.text()).slice(0, 300));
      error.status = response.status;
      throw error;
    }
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error('Supabase returned a non-array payload for ' + path);
    rows.push(...batch);
    if (batch.length < 1000) break;
  }
  return rows;
}

async function readNeon() {
  if (!url) { const error = new Error('NEON_DATABASE_URL is not set'); error.code = '53300'; throw error; }
  const { neon } = await import('@neondatabase/serverless');
  const db = neon(url);
  const [products, categories, redirects] = await Promise.all([
    db`SELECT id, slug, name, category_id, price, old_price, stock, featured, images, unit, variant_group, variant_label, description, product_code, low_at FROM public.storefront_products ORDER BY id ASC`,
    db`SELECT id, name, slug, parent_id, sort_order, is_promo, description, meta_title, meta_description FROM public.categories WHERE active = true ORDER BY sort_order ASC, name ASC`,
    db`SELECT old_slug, product_id FROM public.product_slug_redirects ORDER BY old_slug ASC`
  ]);
  return { products, categories, redirects };
}

async function readSupabase() {
  // Supabase intentionally keeps product_slug_redirects private to browser clients.
  // Reuse the committed redirect snapshot while sourcing the live catalogue and
  // categories from Supabase; an empty RLS-filtered redirect response must not
  // demote an otherwise healthy Supabase catalogue to the older full snapshot.
  const [products, categories, snapshot] = await Promise.all([
    supabaseRows('storefront_products?select=id,slug,name,category_id,price,old_price,stock,featured,images,unit,variant_group,variant_label,description,product_code,low_at&order=id.asc'),
    supabaseRows('categories?select=id,name,slug,parent_id,sort_order,is_promo,description,meta_title,meta_description&active=eq.true&order=sort_order.asc,name.asc'),
    readSnapshot()
  ]);
  return { products, categories, redirects: snapshot.redirects };
}

async function readSnapshot() {
  const snapshot = JSON.parse(readFileSync(FILE, 'utf8'));
  if (!Array.isArray(snapshot.redirects) || !snapshot.redirects.length) {
    if (existsSync('slug-redirects-snapshot.json')) {
      snapshot.redirects = JSON.parse(readFileSync('slug-redirects-snapshot.json', 'utf8'));
    }
  }
  return snapshot;
}

const validate = data => data && Array.isArray(data.products) && data.products.length >= MIN_PRODUCTS &&
  Array.isArray(data.categories) && data.categories.length >= MIN_CATEGORIES &&
  Array.isArray(data.redirects) && data.redirects.length > 0;

const result = await queryWithFailover({
  neon: readNeon,
  supabase: readSupabase,
  snapshot: readSnapshot,
  timeoutMs: 5000,
  supabaseTimeoutMs: 15000,
  validate,
  label: 'catalogue snapshot source'
});
const data = result.data;
if (!validate(data)) {
  throw new Error('Refusing to write snapshot: products=' + (data.products?.length || 0) +
    ', categories=' + (data.categories?.length || 0) + ', redirects=' + (data.redirects?.length || 0));
}
if (result.source === 'snapshot') {
  console.warn('Both databases unavailable; retaining the existing committed catalogue snapshot without rewriting it.');
  process.exit(0);
}

// The browser consumes numeric prices as numbers; Neon numeric columns arrive as strings.
const num = value => value === null || value === undefined ? value : Number(value);
const out = {
  products: data.products.map(row => ({
    ...row,
    price: num(row.price),
    old_price: num(row.old_price),
    stock: num(row.stock)
  })),
  categories: data.categories,
  redirects: data.redirects
};
const next = JSON.stringify(out);
const prev = existsSync(FILE) ? readFileSync(FILE, 'utf8') : '';
if (prev.trim() === next.trim()) {
  console.log(FILE + ' is already current from ' + result.source + ' (' + out.products.length + ' products, ' + out.categories.length + ' categories, ' + out.redirects.length + ' redirects).');
  process.exit(0);
}
writeFileSync(FILE, next + '\n');
console.log('Wrote ' + FILE + ' from ' + result.source + ': ' + out.products.length + ' products, ' +
  out.categories.length + ' categories, ' + out.redirects.length + ' redirects, ' + (next.length / 1024).toFixed(0) + ' KB.');
