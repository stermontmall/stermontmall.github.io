// Fetch the build's auxiliary data from Neon, then Supabase, then committed snapshots.
// Historical slug mappings are required: silently omitting them would orphan legacy product URLs.
// Approved reviews are optional; missing review data never creates fabricated ratings.
import { writeFileSync, appendFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { queryWithFailover } from './scripts/query-with-failover.mjs';

const AUTH = 'https://ep-dry-butterfly-bhytt90y.neonauth.c-10.eu-central-1.aws.neon.tech/stermont/auth';
const REST = 'https://ep-dry-butterfly-bhytt90y.apirest.c-10.eu-central-1.aws.neon.tech/stermont/rest/v1/';
const SUPABASE_REST = 'https://wuuufrmsngawrmgxzlfm.supabase.co/rest/v1/';
const outDir = process.argv[2] || '.';
const PAGE_SIZE = 1000;

const appSource = readFileSync('mobile-shell/app.js', 'utf8');
const anonMatch = appSource.match(/const SUPABASE_ANON_KEY\\s*=\\s*'([^']+)'/);
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || anonMatch?.[1];
if (!SUPABASE_ANON_KEY) throw new Error('Public Supabase anon key is not available');

async function getJson(url, headers = {}) {
  const response = await fetch(url, {
    headers: { accept: 'application/json', ...headers },
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) {
    const error = new Error('HTTP ' + response.status + ': ' + (await response.text()).replace(/\\s+/g, ' ').slice(0, 250));
    error.status = response.status;
    throw error;
  }
  return response.json();
}

async function getNeonRows(path) {
  const tokenPayload = await getJson(AUTH + '/token/anonymous');
  if (typeof tokenPayload?.token !== 'string' || !tokenPayload.token) throw new Error('Neon Auth returned no anonymous token');
  const rows = await getJson(REST + path, { Authorization: 'Bearer ' + tokenPayload.token });
  if (!Array.isArray(rows)) throw new Error('Neon returned a non-array payload for ' + path);
  return rows;
}

async function getSupabaseRows(path) {
  const rows = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const response = await getJson(SUPABASE_REST + path + (path.includes('?') ? '&' : '?') + 'limit=' + PAGE_SIZE + '&offset=' + offset, {
      apikey: SUPABASE_ANON_KEY,
      Authorization: 'Bearer ' + SUPABASE_ANON_KEY
    });
    if (!Array.isArray(response)) throw new Error('Supabase returned a non-array payload for ' + path);
    rows.push(...response);
    if (response.length < PAGE_SIZE) break;
  }
  return rows;
}

async function getSnapshotSlugs() {
  if (existsSync('catalog-snapshot.json')) {
    const snapshot = JSON.parse(readFileSync('catalog-snapshot.json', 'utf8'));
    if (Array.isArray(snapshot.redirects) && snapshot.redirects.length) return snapshot.redirects;
  }
  if (existsSync('slug-redirects-snapshot.json')) {
    const rows = JSON.parse(readFileSync('slug-redirects-snapshot.json', 'utf8'));
    if (Array.isArray(rows) && rows.length) return rows;
  }
  throw new Error('No committed historical slug snapshot is available');
}

// 1. Historical product slugs: Neon -> Supabase -> committed JSON.
const slugResult = await queryWithFailover({
  neon: () => getNeonRows('product_slug_redirects?select=old_slug,product_id&order=old_slug.asc&limit=5000'),
  supabase: () => getSupabaseRows('product_slug_redirects?select=old_slug,product_id&order=old_slug.asc'),
  snapshot: getSnapshotSlugs,
  timeoutMs: 5000,
  supabaseTimeoutMs: 12000,
  validate: rows => Array.isArray(rows) && rows.length > 0,
  label: 'historical product slug map'
});
const slugs = slugResult.data;
writeFileSync(join(outDir, 'slug-redirects.json'), JSON.stringify(slugs));
console.log('Historical slug mappings from ' + slugResult.source + ': ' + slugs.length + '.');

// 2. Approved reviews: optional. Never invent or synthesize reviews/ratings.
let reviews = [];
try {
  const result = await queryWithFailover({
    neon: () => getNeonRows('reviews?status=eq.approved&select=product_name,rating,body,reviewer,created_at&order=created_at.desc&limit=1000'),
    supabase: () => getSupabaseRows('reviews?status=eq.approved&select=product_name,rating,body,reviewer,created_at&order=created_at.desc'),
    snapshot: async () => [],
    timeoutMs: 5000,
    supabaseTimeoutMs: 8000,
    validate: rows => Array.isArray(rows),
    label: 'approved product reviews'
  });
  reviews = result.data;
  console.log('Approved reviews from ' + result.source + ': ' + reviews.length + '.');
} catch (error) {
  console.warn('Could not read approved reviews from either database; continuing without review markup:', error.message);
}
writeFileSync(join(outDir, 'reviews.json'), JSON.stringify(reviews));

if (process.env.GITHUB_ENV) {
  appendFileSync(process.env.GITHUB_ENV, 'SLUG_REDIRECTS_JSON=' + join(outDir, 'slug-redirects.json') + '\\nREVIEWS_JSON=' + join(outDir, 'reviews.json') + '\\n');
}
