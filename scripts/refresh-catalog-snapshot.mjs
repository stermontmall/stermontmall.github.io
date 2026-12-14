// Stermont Arcade - refresh catalog-snapshot.json from Neon.
// The mobile shell (mobile-shell/app.js, loadCatalog) falls back to /catalog-snapshot.json when Neon cannot be reached
// (outage, quota block). That file must therefore be complete and recent, or the fallback shows a stale or partial shop.
// This script rewrites it from the live Neon tables. Same shape the shell reads: { products: [...], categories: [...] }.
//   products   = public.storefront_products, only the columns the shell uses (no description, no cost)
//   categories = public.categories where active, same columns as CAT_Q in app.js
// Safety: it REFUSES to overwrite the file when Neon returns suspiciously few rows (an empty or half-empty
// snapshot would be worse than a stale one). Override the floors with MIN_PRODUCTS / MIN_CATEGORIES if the shop shrinks on purpose.
// Needs NEON_DATABASE_URL. Run: node scripts/refresh-catalog-snapshot.mjs
import { writeFileSync, readFileSync, existsSync } from 'node:fs';

const url = process.env.NEON_DATABASE_URL;
if (!url) { console.error('NEON_DATABASE_URL is not set.'); process.exit(1); }
const MIN_PRODUCTS = Number(process.env.MIN_PRODUCTS) || 500;
const MIN_CATEGORIES = Number(process.env.MIN_CATEGORIES) || 20;
const FILE = 'catalog-snapshot.json';

const { neon } = await import('@neondatabase/serverless');
const db = neon(url);

const products = await db`
  SELECT id, slug, name, category_id, price, old_price, stock, featured, images, unit, variant_group, variant_label
  FROM public.storefront_products
  ORDER BY id ASC`;
const categories = await db`
  SELECT id, name, slug, parent_id, sort_order, is_promo
  FROM public.categories
  WHERE active = true
  ORDER BY sort_order ASC, name ASC`;

if (products.length < MIN_PRODUCTS || categories.length < MIN_CATEGORIES) {
  console.error(`Refusing to write ${FILE}: got ${products.length} products (min ${MIN_PRODUCTS}) and ${categories.length} categories (min ${MIN_CATEGORIES}).`);
  process.exit(1);
}
// The shell reads numbers from PostgREST as numbers; the serverless driver returns numeric columns as strings.
const num = v => (v === null || v === undefined ? v : Number(v));
const out = {
  products: products.map(r => ({ ...r, price: num(r.price), old_price: num(r.old_price), stock: num(r.stock) })),
  categories
};
const next = JSON.stringify(out);
const prev = existsSync(FILE) ? readFileSync(FILE, 'utf8') : '';
if (prev.trim() === next.trim()) { console.log(`${FILE} is already up to date (${products.length} products, ${categories.length} categories).`); process.exit(0); }
writeFileSync(FILE, next + '\n');
console.log(`Wrote ${FILE}: ${products.length} products, ${categories.length} categories, ${(next.length / 1024).toFixed(0)} KB.`);
