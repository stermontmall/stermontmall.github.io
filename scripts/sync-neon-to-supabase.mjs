// Keep Supabase's read-only storefront mirror current from Neon.
// Required env: NEON_DATABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
// The service-role key is used only in GitHub Actions; never expose it to browser code.
import pg from 'pg';

const { Client } = pg;
const neonUrl = process.env.NEON_DATABASE_URL;
const supabaseUrl = (process.env.SUPABASE_URL || 'https://wuuufrmsngawrmgxzlfm.supabase.co').replace(/\/$/, '');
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
  // Mirror existing Neon orders and their public tracking history to the backup database.
  // The id is intentionally omitted: Supabase keeps its own stable order UUID when an
  // ambiguous fallback submission with the same ref already exists there.
  const orders = (await client.query(`
    SELECT created_at,updated_at,ref,user_id,customer_name,phone,email,method,county,address,notes,
           items,subtotal,status,stage,handled_at,pay_code,pay_amount,pay_verified,voucher_code,
           discount,sales_recorded,decline_reason,courier,tracking_code,eta,tracking_note
    FROM public.orders ORDER BY created_at,ref
  `)).rows.map(row => ({ ...row, synced_to_neon_at: new Date().toISOString(), neon_sync_error: null }));
  const orderEvents = (await client.query(`
    SELECT order_ref,stage,note,public_visible,actor_email,created_at
    FROM public.order_events ORDER BY created_at,order_ref
  `)).rows;

  if (products.length < 500 || categories.length < 20 || deliveryFees.length < 40) {
    throw new Error('Safety stop: Neon returned unexpectedly small source data (' +
      products.length + ' products, ' + categories.length + ' categories, ' + deliveryFees.length + ' delivery rows).');
  }

  const counts = {
    categories: await upsert('categories', 'id', categories),
    products: await upsert('products', 'id', products),
    deliveryFees: await upsert('delivery_fees', 'county', deliveryFees),
    publishingRules: await upsert('publishing_rules', 'key', publishingRules),
    orders: 0,
    orderEvents: 0
  };
  // Upsert by unique public order reference, not UUID, so a backup-created order
  // with the same reference is reconciled to the Neon primary without changing its
  // Supabase UUID or breaking its event foreign keys.
  counts.orders = await upsert('orders', 'ref', orders);
  const supabaseOrders = [];
  for (let offset = 0; ; offset += 1000) {
    const response = await fetch(supabaseUrl + '/rest/v1/orders?select=ref,id&order=created_at.asc', {
      headers: { ...headers, Range: offset + '-' + (offset + 999), 'Range-Unit': 'items' }
    });
    if (!response.ok) throw new Error('Could not map mirrored order references HTTP ' + response.status + ': ' + (await response.text()).slice(0, 600));
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error('Supabase returned an invalid order-reference page');
    supabaseOrders.push(...batch);
    if (batch.length < 1000) break;
  }
  const supabaseOrderIds = new Map(supabaseOrders.map(row => [row.ref, row.id]));
  const safeEvents = orderEvents
    .filter(event => supabaseOrderIds.has(event.order_ref))
    .map(event => ({ ...event, order_id: supabaseOrderIds.get(event.order_ref) }));
  counts.orderEvents = await upsert('order_events', 'order_ref,stage,created_at', safeEvents);
  const verify = await fetch(supabaseUrl +
    '/rest/v1/products?select=id&active=eq.true&limit=1', { headers: { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey, Prefer: 'count=exact' } });
  if (!verify.ok) throw new Error('Supabase verification HTTP ' + verify.status + ': ' + (await verify.text()).slice(0, 600));
  const range = verify.headers.get('content-range') || '';
  const activeCount = Number((range.split('/')[1] || '').replace('*',''));
  if (Number.isFinite(activeCount) && activeCount < 500) throw new Error('Supabase active product count unexpectedly low: ' + activeCount);

  const detail = JSON.stringify({ counts, neonProducts: products.length, neonActiveProducts: products.filter(x => x.active).length,
    neonCategories: categories.length, neonDeliveryFees: deliveryFees.length, neonOrders: orders.length,
    neonOrderEvents: orderEvents.length, supabaseActiveProducts: activeCount || null });
  await logSync(true, detail);
  console.log('Supabase catalogue mirror updated:', detail);
} catch (error) {
  await logSync(false, error.message);
  console.error(error);
  process.exitCode = 1;
} finally {
  await client.end();
}
