// Keep Supabase's read-only storefront mirror current from Neon.
// Required env: NEON_DATABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
// The service-role key is used only in GitHub Actions; never expose it to browser code.
import pg from 'pg';

const { Client } = pg;
const neonUrl = process.env.NEON_DATABASE_URL;
const supabaseUrl = (process.env.SUPABASE_URL || 'https://wuuufrmsngawrmgxzlfm.supabase.co').replace(/\\/$/, '');
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!neonUrl || !serviceKey) {
  console.error('Missing NEON_DATABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

const client = new Client({ connectionString: neonUrl, ssl: { rejectUnauthorized: true } });
const headers = {
  apikey: serviceKey,
  Authorization: 'Bearer ' + serviceKey,
  'Content-Type': 'application/json',
  Prefer: 'resolution=merge-duplicates,return=minimal'
};

async function upsert(table, conflict, rows) {
  let written = 0;
  for (let i = 0; i < rows.length; i += 100) {
    const batch = rows.slice(i, i + 100);
    const url = supabaseUrl + '/rest/v1/' + table + '?on_conflict=' + encodeURIComponent(conflict);
    const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(batch) });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 1200);
      throw new Error(table + ' upsert HTTP ' + response.status + ': ' + detail);
    }
    written += batch.length;
  }
  return written;
}

async function logSync(ok, detail) {
  try {
    await fetch(supabaseUrl + '/rest/v1/sync_log', {
      method: 'POST',
      headers,
      body: JSON.stringify({ job: 'neon-to-supabase-catalog-sync', ok, detail: detail.slice(0, 1800) })
    });
  } catch (error) {
    console.error('Could not write sync_log:', error.message);
  }
}

await client.connect();
try {
  const categories = (await client.query(`
    SELECT id,name,slug,parent_id,description,meta_title,meta_description,keywords,
           sort_order,is_promo,active,created_at,updated_at,legacy_id,top_label,top_sort,image_url
    FROM public.categories
    ORDER BY (parent_id IS NOT NULL), sort_order, name
  `)).rows;
  const products = (await client.query(`
    SELECT id,slug,name,category_id,description,price,old_price,stock,low_at,featured,active,
           images,unit,variant_group,variant_label,product_code,meta_title,meta_description,
           alt_text,keywords,attributes,created_at,updated_at
    FROM public.products
    ORDER BY id
  `)).rows;
  const deliveryFees = (await client.query(`
    SELECT county,region,fee,eta,active,sort,updated_at
    FROM public.delivery_fees ORDER BY sort,county
  `)).rows;
  const publishingRules = (await client.query(`
    SELECT key,version,title,content,updated_at FROM public.publishing_rules
  `)).rows;

  if (products.length < 500 || categories.length < 20 || deliveryFees.length < 40) {
    throw new Error('Safety stop: Neon returned unexpectedly small source data (' +
      products.length + ' products, ' + categories.length + ' categories, ' + deliveryFees.length + ' delivery rows).');
  }

  const counts = {
    categories: await upsert('categories', 'id', categories),
    products: await upsert('products', 'id', products),
    deliveryFees: await upsert('delivery_fees', 'county', deliveryFees),
    publishingRules: await upsert('publishing_rules', 'key', publishingRules)
  };
  const verify = await fetch(supabaseUrl +
    '/rest/v1/products?select=id&active=eq.true&limit=1', { headers: { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey, Prefer: 'count=exact' } });
  if (!verify.ok) throw new Error('Supabase verification HTTP ' + verify.status + ': ' + (await verify.text()).slice(0, 600));
  const range = verify.headers.get('content-range') || '';
  const activeCount = Number((range.split('/')[1] || '').replace('*',''));
  if (Number.isFinite(activeCount) && activeCount < 500) throw new Error('Supabase active product count unexpectedly low: ' + activeCount);

  const detail = JSON.stringify({ counts, neonProducts: products.length, neonActiveProducts: products.filter(x => x.active).length,
    neonCategories: categories.length, neonDeliveryFees: deliveryFees.length, supabaseActiveProducts: activeCount || null });
  await logSync(true, detail);
  console.log('Supabase catalogue mirror updated:', detail);
} catch (error) {
  await logSync(false, error.message);
  console.error(error);
  process.exitCode = 1;
} finally {
  await client.end();
}
