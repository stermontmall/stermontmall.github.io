// Secure Version 8 publisher for the live Supabase fallback catalogue.
// Usage: node scripts/v8-supabase-publish.mjs data/v8-batches/<batch>.json
// Requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. Never prints credentials.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { validateBatch, wordCount } from './v8-validate-batch.mjs';

const PROJECT_REF = 'wuuufrmsngawrmgxzlfm';
const IMAGEKIT_PREFIX = 'https://ik.imagekit.io/w6hxfnwmw/products/';
const REQUIRED = ['name','slug','category_id','description','price','cost','unit','meta_title','meta_description','keywords','alt_text','images','attributes'];
const OPTIONAL = ['variant_group','variant_label','seo_name','seo_title','stock_status','gtin','mpn'];
const enc = (s) => encodeURIComponent(String(s));
const inFilter = (ids) => `in.(${ids.map((x) => String(x).replace(/[(),"]/g, '')).join(',')})`;

function assertBatchPath(path) {
  if (!/^data\/v8-batches\/[a-z0-9][a-z0-9._-]*\.json$/i.test(path) || path.includes('..')) {
    throw new Error('Batch file must be a JSON file inside data/v8-batches/.');
  }
}
function safeRow(p) {
  const row = {};
  for (const key of REQUIRED) row[key] = p[key];
  for (const key of OPTIONAL) if (p[key] !== undefined && p[key] !== null && p[key] !== '') row[key] = p[key];
  row.stock = 1000;
  row.low_at = 50;
  row.active = false;
  row.product_code = null;
  row.attributes = {
    ...p.attributes,
    workflow_version: 8,
    description_word_count: Number(p.attributes.description_word_count) || String(p.description || '').trim().split(/\s+/).filter(Boolean).length,
    description_minimum_words: 800,
    publication_target: 'supabase'
  };
  return row;
}
async function responseJson(response, label) {
  const raw = await response.text();
  if (!response.ok) throw new Error(`${label} failed (HTTP ${response.status}): ${raw.slice(0, 700)}`);
  if (!raw) return [];
  try { return JSON.parse(raw); } catch { throw new Error(`${label} returned invalid JSON.`); }
}
function makeApi(baseUrl, key, fetchImpl) {
  const root = baseUrl.replace(/\/$/, '') + '/rest/v1/';
  async function request(path, { method = 'GET', body, prefer, headers = {} } = {}) {
    const response = await fetchImpl(root + path, {
      method,
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(prefer ? { Prefer: prefer } : {}),
        ...headers
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(30000)
    });
    return responseJson(response, `${method} ${path.split('?')[0]}`);
  }
  return { request };
}

async function verifyImage(url, fetchImpl) {
  if (typeof url !== 'string' || !url.startsWith(IMAGEKIT_PREFIX)) throw new Error('Image URL is not on the approved Stermont ImageKit product path.');
  const r = await fetchImpl(url, { method: 'GET', headers: { Range: 'bytes=0-32' }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
  if (new URL(r.url || url).hostname !== 'ik.imagekit.io') throw new Error('ImageKit verification redirected away from the approved CDN.');
  const type = (r.headers.get('content-type') || '').split(';')[0].toLowerCase();
  if (r.status !== 200 && r.status !== 206) throw new Error(`ImageKit image check failed (HTTP ${r.status}).`);
  if (type !== 'image/jpeg') throw new Error(`ImageKit image is not verified JPEG (received ${type || 'no content-type'}).`);
  if (r.body) await r.body.cancel().catch(() => {});
}

export async function publishBatch(rows, { baseUrl, key, fetchImpl = fetch, onLog = () => {} } = {}) {
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('Batch must be a non-empty JSON array.');
  if (!baseUrl || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');
  const host = new URL(baseUrl).hostname;
  if (host !== `${PROJECT_REF}.supabase.co`) throw new Error('Refusing to publish: SUPABASE_URL does not match the approved fallback project.');
  const report = validateBatch(rows);
  const failures = report.filter((x) => !x.ok);
  if (failures.length) throw new Error('Version 8 validation failed: ' + failures.map((x) => `${x.slug}: ${x.errors.join('; ')}`).join(' | '));
  for (const p of rows) {
    for (const field of REQUIRED) if (p[field] === undefined || p[field] === null || p[field] === '') throw new Error(`${p.slug}: required field ${field} is missing.`);
    if (Number(p.stock ?? 1000) !== 1000) throw new Error(`${p.slug}: Version 8 stock must be 1000.`);
    if (p.product_code) throw new Error(`${p.slug}: Supabase-only product_code must remain null.`);
    if (p.active === true) throw new Error(`${p.slug}: input batch must not request direct activation.`);
  }

  const api = makeApi(baseUrl, key, fetchImpl);
  const slugs = [...new Set(rows.map((p) => p.slug))];
  if (slugs.length !== rows.length) throw new Error('Duplicate slugs in batch; no database writes were made.');
  const familyNames = new Map();
  const familyGroups = new Map();
  for (const p of rows) {
    const nameKey = String(p.name).trim().toLowerCase();
    const groupKey = p.variant_group || '';
    if (groupKey && familyGroups.has(groupKey) && familyGroups.get(groupKey) !== nameKey) throw new Error('A variant_group cannot be shared by different product names.');
    if (groupKey) familyGroups.set(groupKey, nameKey);
    if (!familyNames.has(nameKey)) familyNames.set(nameKey, []);
    familyNames.get(nameKey).push(p);
  }
  for (const [name, family] of familyNames) {
    if (family.length > 1) {
      const group = family[0].variant_group;
      const labels = new Set(family.map((p) => String(p.variant_label || '').trim().toLowerCase()));
      if (!group || family.some((p) => p.variant_group !== group || !p.variant_label) || labels.size !== family.length || family.some((p) => p.description !== family[0].description)) {
        throw new Error('Repeated product names in a batch must share one variant_group, unique pack labels and one identical family description.');
      }
    }
  }
  const categories = [...new Set(rows.map((p) => p.category_id))];
  for (const categoryId of categories) {
    const found = await api.request(`categories?id=eq.${enc(categoryId)}&select=id,active&limit=1`);
    if (!found.length || found[0].active !== true) throw new Error(`Category ${categoryId} is missing or inactive; no database writes were made.`);
  }
  // Check the database and static catalogue before any write.
  const sitemap = readFileSync('sitemap-products.xml', 'utf8');
  const productNames = readFileSync('product-names.json', 'utf8');
  for (const p of rows) {
    if (sitemap.includes(`/p/${p.slug}.html`) || productNames.includes(JSON.stringify(p.slug))) throw new Error(`Duplicate product already appears in the static catalogue: ${p.slug}. No database writes were made.`);
    const bySlug = await api.request(`products?slug=eq.${enc(p.slug)}&select=id,slug,name,active&limit=2`);
    if (bySlug.length) throw new Error(`Duplicate slug already exists in Supabase: ${p.slug}. No database writes were made.`);
    const byName = await api.request(`products?name=ilike.${enc(p.name)}&select=id,slug,name,category_id,description,variant_group,variant_label&limit=100`);
    if (byName.length) {
      const sameFamily = p.variant_group && byName.every((x) => x.variant_group === p.variant_group && x.category_id === p.category_id && x.description === p.description);
      const packExists = byName.some((x) => String(x.variant_label || '').trim().toLowerCase() === String(p.variant_label || '').trim().toLowerCase());
      if (!sameFamily || !p.variant_label || packExists) throw new Error(`Product name already exists in Supabase; only a genuinely missing pack in the same variant_group may be added: ${p.name}. No database writes were made.`);
    }
    if (p.variant_group) {
      const groupRows = await api.request(`products?variant_group=eq.${enc(p.variant_group)}&select=id,name,slug,variant_label&limit=100`);
      if (groupRows.some((x) => String(x.name).trim().toLowerCase() !== String(p.name).trim().toLowerCase())) throw new Error(`variant_group is already assigned to a different product family: ${p.variant_group}. No database writes were made.`);
    }
    for (const image of p.images) await verifyImage(image, fetchImpl);
  }

  const inserted = [];
  try {
    for (const p of rows) {
      const created = await api.request('products?select=id,slug,name,price,cost,stock,low_at,active,images', {
        method: 'POST', body: safeRow(p), prefer: 'return=representation'
      });
      if (!Array.isArray(created) || created.length !== 1 || !created[0].id) throw new Error(`Insert did not return exactly one product for ${p.slug}.`);
      inserted.push({ id: created[0].id, slug: p.slug, row: p });
      onLog(`Inserted inactive: ${p.slug}`);
    }
  } catch (error) {
    if (inserted.length) {
      try {
        await api.request(`products?id=${inFilter(inserted.map((x) => x.id))}`, { method: 'DELETE', prefer: 'return=minimal' });
        onLog(`Removed ${inserted.length} incomplete inactive rows created by this failed run.`);
      } catch (cleanupError) {
        throw new Error(`${error.message} Cleanup also failed; ${inserted.length} rows remain inactive. ${cleanupError.message}`);
      }
    }
    throw error;
  }

  const ids = inserted.map((x) => x.id);
  try {
    // One separate SQL UPDATE activates only rows inserted by this run.
    const activated = await api.request(`products?id=${inFilter(ids)}&active=eq.false&select=id,slug,active,stock,low_at,price,cost,images`, {
      method: 'PATCH', body: { active: true, low_at: 50 }, prefer: 'return=representation'
    });
    if (!Array.isArray(activated) || activated.length !== ids.length || activated.some((x) => x.active !== true || Number(x.stock) !== 1000 || Number(x.low_at) !== 50)) {
      throw new Error('Activation verification failed; the new rows will be deactivated.');
    }
    const verified = await api.request(`products?id=${inFilter(ids)}&select=id,slug,name,active,stock,low_at,price,cost,images`);
    if (verified.length !== ids.length || verified.some((x) => x.active !== true || Number(x.stock) !== 1000 || Number(x.low_at) !== 50 || !Array.isArray(x.images) || !x.images.length)) {
      throw new Error('Post-activation database verification failed; the new rows will be deactivated.');
    }
    const audit = inserted.map(({ id, row }) => ({
      action: 'publish', entity_type: 'product', entity_id: id,
      actor_email: 'github-actions[bot]',
      details: {
        slug: row.slug, target: 'supabase', source_type: row.attributes.source_type,
        baseline_cost: Number(row.cost), selling_price: Number(row.price),
        workflow_version: 8,
        description_word_count: Number(row.attributes.description_word_count) || String(row.description).trim().split(/\s+/).length,
        competitor_source_exclusion_checked: true
      }
    }));
    try {
      await api.request('admin_audit_log', { method: 'POST', body: audit, prefer: 'return=minimal' });
    } catch (auditError) {
      await api.request(`products?id=${inFilter(ids)}`, { method: 'PATCH', body: { active: false }, prefer: 'return=minimal' });
      throw new Error(`Audit log write failed; newly activated products were deactivated: ${auditError.message}`);
    }
    return verified.map((x) => ({ id: x.id, slug: x.slug, active: x.active, price: x.price, cost: x.cost, stock: x.stock, url: `https://stermontarcade.co.ke/p/${x.slug}.html` }));
  } catch (error) {
    // Never leave a product live when the required post-write verification fails.
    await api.request(`products?id=${inFilter(ids)}`, { method: 'PATCH', body: { active: false }, prefer: 'return=minimal' }).catch(() => {});
    throw error;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  try {
    const file = process.argv[2] || '';
    assertBatchPath(file);
    const rows = JSON.parse(readFileSync(file, 'utf8'));
    const result = await publishBatch(rows, {
      baseUrl: process.env.SUPABASE_URL || `https://${PROJECT_REF}.supabase.co`,
      key: process.env.SUPABASE_SERVICE_ROLE_KEY,
      onLog: (line) => console.log(line)
    });
    console.log(JSON.stringify({ target: 'supabase', published: result.length, products: result }, null, 2));
  } catch (error) {
    console.error(`::error::Version 8 Supabase publishing stopped safely: ${error.message}`);
    process.exit(1);
  }
}
