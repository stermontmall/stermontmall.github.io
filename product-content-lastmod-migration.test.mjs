// Version 8 migration contract: SEO metadata is automatic and must never gate activation.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync('migrations/2026-12-01-product-content-lastmod-v8.sql', 'utf8');
const generator = readFileSync('generate-products.mjs', 'utf8');
const sync = readFileSync('neon-automation-sync.mjs', 'utf8');

assert.match(migration, /ADD COLUMN IF NOT EXISTS content_updated_at timestamptz/i);
assert.match(migration, /CREATE OR REPLACE FUNCTION public\.set_product_content_updated_at/i);
assert.match(migration, /NEW\.description[\s\S]*NEW\.price[\s\S]*NEW\.images[\s\S]*NEW\.meta_title/i);
assert.doesNotMatch(migration, /NEW\.(?:active|stock|stock_status)\b/i, 'activation and inventory-only fields must not advance content lastmod');
assert.doesNotMatch(migration, /UPDATE\s+public\.products\s+SET\s+active\s*=/i, 'SEO migration must never change product activation');
assert.match(migration, /WHERE key = 'publish_products'/i, 'only the Version 8 publishing rule is extended');
assert.match(migration, /MUST NOT block active = true/i, 'standing rule explicitly preserves unrestricted activation');
assert.match(generator, /productRow\?\.content_updated_at[\s\S]*productRow\?\.updated_at[\s\S]*productRow\?\.created_at/i, 'product sitemap lastmod considers content, row-update and creation timestamps in priority order');
assert.match(sync, /lastmod timestamptz/i, 'Neon inspection snapshot preserves timestamp precision');
assert.match(sync, /NULLIF\(u\.lastmod,' '\)\s*::timestamptz|NULLIF\(u\.lastmod,''\)::timestamptz/i, 'Neon queue sync stores timestamp values, not date-only values');
const selectShapes = [...generator.matchAll(/^\s*'(id,product_code,[^']+)'/gm)].map(m => m[1]);
assert.ok(selectShapes.some(c => /(^|,)slug(,|$)/.test(c) && !c.includes('content_updated_at')),
  'the catalogue loader needs a slug-bearing select shape that works before the content_updated_at migration is applied');
console.log('Version 8 content-lastmod migration contract passed.');
