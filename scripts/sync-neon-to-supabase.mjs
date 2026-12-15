// Keep Supabase's read-only storefront mirror current from Neon.
// Required env: NEON_DATABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
// The service-role key is used only in GitHub Actions; never expose it to browser code.
//
// Data-transfer saver: the full catalogue is about 6 MB, and pulling it every hour used most of
// Neon's free 5 GB monthly transfer. A tiny fingerprint query now runs first, and the full copy only
// happens when the fingerprint changed or the last good sync is older than MAX_AGE_HOURS.
//
// Order-edit safety: orders edited in the Supabase emergency admin (failover_edit_pending = true) are
// skipped here until the Supabase job push_order_edits_to_neon() has copied them back to Neon.
import pg from 'pg';

const { Client } = pg;
const neonUrl = process.env.NEON_DATABASE_URL;
const supabaseUrl = (process.env.SUPABASE_URL || 'https://wuuufrmsngawrmgxzlfm.supabase.co').replace(/\/$/, '');
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const MAX_AGE_HOURS = Number(process.env.SYNC_MAX_AGE_HOURS || 24);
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

// Last successful run of this job: when it ran and which fingerprint it copied.
async function lastGoodSync() {
  try {
    const response = await fetch(supabaseUrl +
      '/rest/v1/sync_log?job=eq.neon-to-supabase-catalog-sync&ok=eq.true&order=at.desc&limit=1&select=at,detail',
      { headers: { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey } });
    if (!response.ok) return null;
    const rows = await response.json();
    if (!Array.isArray(rows) || !rows.length) return null;
    let fingerprint = null;
    try { fingerprint = JSON.parse(rows[0].detail).fingerprint || null; } catch (error) { /* older log rows have none */ }
    return { at: Date.parse(rows[0].at), fingerprint };
  } catch (error) {
    return null;
  }
}

// Refs of orders edited in the Supabase emergency admin that Neon has not received yet.
// If this cannot be read, the sync stops rather than risk overwriting those edits.
async function pendingFailoverRefs() {
  const refs = new Set();
  for (let offset = 0; ; offset += 1000) {
    const response = await fetch(supabaseUrl + '/rest/v1/orders?failover_edit_pending=eq.true&select=ref&order=ref.asc', {
      headers: { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey, Range: offset + '-' + (offset + 999), 'Range-Unit': 'items' }
    });
    if (!response.ok) throw new Error('Could not read orders with pending failover edits HTTP ' + response.status + ': ' + (await response.text()).slice(0, 600));
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error('Supabase returned an invalid pending-edits page');
    batch.forEach(row => refs.add(row.ref));
    if (batch.length < 1000) break;
  }
  return refs;
}

// Unpushed Supabase emergency-admin writes must survive a Neon mirror refresh.
// Fail closed if the outbox cannot be read; otherwise a refresh could erase failover edits.
async function pendingFailoverActionKeys() {
  const pending = {
    expenses: new Set(), sales: new Set(), stockRestocks: new Set(),
    lossLogs: new Set(), vouchers: new Set(), paymentSettings: new Set()
  };
  const add = (set, value) => { if (value !== null && value !== undefined && String(value) !== '') set.add(String(value)); };
  // pg returns timestamptz as JS Date (millisecond precision); normalize outbox ISO timestamps the same way.
  const timeKey = value => { const ms = Date.parse(value); return Number.isFinite(ms) ? String(ms) : String(value); };
  for (let offset = 0; ; offset += 1000) {
    const response = await fetch(supabaseUrl + '/rest/v1/failover_outbox?pushed_at=is.null&select=kind,payload&order=id.asc', {
      headers: { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey, Range: offset + '-' + (offset + 999), 'Range-Unit': 'items' }
    });
    if (!response.ok) throw new Error('Could not read pending Supabase failover actions HTTP ' + response.status + ': ' + (await response.text()).slice(0, 600));
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error('Supabase returned an invalid pending failover-action page');
    for (const item of batch) {
      const p = item.payload || {}, row = p.row || {}, old = p.old || {};
      if (item.kind === 'expenses') { add(pending.expenses, timeKey(row.created_at)); add(pending.expenses, timeKey(old.created_at)); }
      else if (item.kind === 'vouchers') { add(pending.vouchers, row.code); add(pending.vouchers, old.code); }
      else if (item.kind === 'payment_settings') { add(pending.paymentSettings, row.key); add(pending.paymentSettings, old.key); }
      else if (item.kind === 'sale' || item.kind === 'reverse_sale') {
        for (const line of (Array.isArray(p.lines) ? p.lines : [])) add(pending.sales, String(line.order_ref || p.ref || '') + '|' + String(line.product_id || ''));
      } else if (item.kind === 'restock') add(pending.stockRestocks, String(p.product_id || '') + '|' + timeKey(p.created_at || ''));
      else if (item.kind === 'loss') add(pending.lossLogs, String(p.product_id || '') + '|' + String(p.created_at || ''));
    }
    if (batch.length < 1000) break;
  }
  return pending;
}

await client.connect();
try {
  // Tiny query (a few hundred bytes): row counts and newest change time for every mirrored table.
  const fingerprint = (await client.query(`
    SELECT concat_ws('|',
      (SELECT count(*) || ':' || coalesce(max(updated_at)::text, '') FROM public.products),
      (SELECT count(*) || ':' || coalesce(max(updated_at)::text, '') FROM public.sellers),
      (SELECT count(*) || ':' || coalesce(max(updated_at)::text, '') FROM public.product_variants),
      (SELECT count(*) || ':' || coalesce(max(updated_at)::text, '') FROM public.categories),
      (SELECT count(*) || ':' || coalesce(max(updated_at)::text, '') FROM public.delivery_fees),
      (SELECT count(*) || ':' || coalesce(max(updated_at)::text, '') FROM public.publishing_rules),
      (SELECT count(*) || ':' || coalesce(max(updated_at)::text, '') FROM public.orders),
      (SELECT count(*) || ':' || coalesce(max(created_at)::text, '') FROM public.order_events),
      (SELECT count(*) || ':' || coalesce(max(updated_at)::text, '') FROM public.advert_drafts),
      (SELECT count(*) || ':' || coalesce(max(created_at)::text, '') FROM public.advert_publish_audit),
      (SELECT count(*) || ':' || coalesce(max(updated_at)::text, '') FROM public.chat_conversations),
      (SELECT count(*) || ':' || coalesce(max(created_at)::text, '') FROM public.chat_messages),
      (SELECT count(*) || ':' || coalesce(max(updated_at)::text, '') FROM public.client_quotations),
      (SELECT count(*) || ':' || coalesce(max(synced_at)::text, '') FROM public.content_topics),
      (SELECT count(*) || ':' || coalesce(max(inspected_at)::text, '') FROM public.google_index_inspections),
      (SELECT count(*) || ':' || coalesce(max(synced_at)::text, '') FROM public.google_product_sitemap_urls),
      (SELECT count(*) || ':' || coalesce(max(submitted_at)::text, '') FROM public.google_sitemap_submissions),
      (SELECT count(*) || ':' || coalesce(max(coalesce(replied_at,created_at))::text, '') FROM public.messages),
      (SELECT count(*) || ':' || coalesce(max(created_at)::text, '') FROM public.mpesa_c2b_payments),
      (SELECT count(*) || ':' || coalesce(max(updated_at)::text, '') FROM public.mpesa_payments),
      (SELECT count(*) || ':' || coalesce(max(sent_at)::text, '') FROM public.order_notifications),
      (SELECT count(*) || ':' || coalesce(max(created_at)::text, '') || ':' || coalesce(md5(string_agg(to_jsonb(r)::text, E'\\n' ORDER BY id)), '') FROM public.reviews r),
      (SELECT count(*) || ':' || coalesce(max(created_at)::text, '') FROM public.search_logs),
      (SELECT count(*) || ':' || coalesce(max(synced_at)::text, '') FROM public.search_performance_daily),
      (SELECT count(*) || ':' || coalesce(max(synced_at)::text, '') FROM public.search_performance_details),
      (SELECT count(*) || ':' || coalesce(max(synced_at)::text, '') FROM public.search_performance_pages),
      (SELECT count(*) || ':' || coalesce(max(created_at)::text, '') FROM public.seo_audits),
      (SELECT count(*) || ':' || coalesce(max(updated_at)::text, '') FROM public.service_catalog),
      (SELECT count(*) || ':' || coalesce(max(created_at)::text, '') FROM public.expenses),
      (SELECT count(*) || ':' || coalesce(max(sold_at)::text, '') FROM public.sales),
      (SELECT count(*) || ':' || coalesce(max(created_at)::text, '') FROM public.stock_restocks),
      (SELECT count(*) || ':' || coalesce(max(created_at)::text, '') FROM public.loss_logs),
      (SELECT count(*) || ':' || coalesce(max(created_at)::text, '') FROM public.vouchers),
      (SELECT count(*) || ':' || coalesce(md5(string_agg(to_jsonb(b)::text, E'\\n' ORDER BY slug)), '') FROM public.blog_posts b),
      (SELECT count(*) || ':' || coalesce(md5(string_agg(to_jsonb(r)::text, E'\\n' ORDER BY old_slug)), '') FROM public.product_slug_redirects r),
      (SELECT count(*) || ':' || coalesce(md5(string_agg(to_jsonb(p)::text, E'\\n' ORDER BY id)), '') FROM public.mpesa_c2b_payments p),
      (SELECT count(*) || ':' || coalesce(md5(string_agg(to_jsonb(e)::text, E'\\n' ORDER BY id)), '') FROM public.expenses e),
      (SELECT count(*) || ':' || coalesce(md5(string_agg(to_jsonb(s)::text, E'\\n' ORDER BY id)), '') FROM public.sales s),
      (SELECT count(*) || ':' || coalesce(md5(string_agg(to_jsonb(r)::text, E'\\n' ORDER BY id)), '') FROM public.stock_restocks r),
      (SELECT count(*) || ':' || coalesce(md5(string_agg(to_jsonb(l)::text, E'\\n' ORDER BY id)), '') FROM public.loss_logs l),
      (SELECT count(*) || ':' || coalesce(md5(string_agg(to_jsonb(v)::text, E'\\n' ORDER BY id)), '') FROM public.vouchers v),
      (SELECT count(*) || ':' || coalesce(md5(string_agg(key || ':' || value, E'\\n' ORDER BY key)), '') FROM public.payment_settings),
      (SELECT count(*) || ':' || coalesce(max(updated_at)::text, '') FROM public.service_posts),
      (SELECT count(*) || ':' || coalesce(max(coalesce(handled_at,created_at))::text, '') FROM public.service_quotes)
    ) AS fp
  `)).rows[0].fp;

  const last = await lastGoodSync();
  const ageHours = last ? (Date.now() - last.at) / 3600000 : Infinity;
  if (last && last.fingerprint === fingerprint && ageHours < MAX_AGE_HOURS) {
    console.log('Neon data unchanged since the last good sync (' + ageHours.toFixed(1) + ' h ago); skipping the full copy.');
    process.exit(0);
  }

  const categories = (await client.query(`
    SELECT id,name,slug,parent_id,description,meta_title,meta_description,keywords,
           sort_order,is_promo,active,created_at,updated_at,legacy_id,top_label,top_sort,image_url
    FROM public.categories
    ORDER BY (parent_id IS NOT NULL), sort_order, name
  `)).rows;
  // Mirror seller parents before products because products.seller_id has a foreign key.
  const sellers = (await client.query(`
    SELECT id,name,email,phone,active,created_at,updated_at
    FROM public.sellers ORDER BY id
  `)).rows;
  const products = (await client.query(`
    SELECT id,slug,name,category_id,description,price,cost,old_price,stock,low_at,featured,active,
           images,unit,variant_group,variant_label,product_code,meta_title,meta_description,
           alt_text,keywords,description_backup,attributes,created_at,updated_at,seo_name,seo_title,
           stock_status,gtin,mpn,seller_id,content_updated_at,priority_score
    FROM public.products
    ORDER BY id
  `)).rows;
  const productVariants = (await client.query(`
    SELECT id,product_id,sku,pack_size,price,cost,stock_qty,image_url,sort_order,is_default,created_at,updated_at
    FROM public.product_variants ORDER BY product_id,sort_order,id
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

  // Mirror every remaining live admin/reporting table. Parent rows are copied before
  // their children; private/customer/payment data is written only with the Actions secret.
  const advertDrafts = (await client.query('SELECT * FROM public.advert_drafts ORDER BY id')).rows;
  const advertPublishAudit = (await client.query('SELECT * FROM public.advert_publish_audit ORDER BY id')).rows;
  const chatConversations = (await client.query('SELECT * FROM public.chat_conversations ORDER BY id')).rows;
  const chatMessages = (await client.query('SELECT * FROM public.chat_messages ORDER BY created_at,id')).rows;
  const clientQuotations = (await client.query('SELECT * FROM public.client_quotations ORDER BY created_at,id')).rows;
  const contentTopics = (await client.query('SELECT * FROM public.content_topics ORDER BY slug')).rows;
  const googleIndexInspections = (await client.query('SELECT * FROM public.google_index_inspections ORDER BY url')).rows;
  const googleProductSitemapUrls = (await client.query('SELECT * FROM public.google_product_sitemap_urls ORDER BY url')).rows;
  const googleSitemapSubmissions = (await client.query('SELECT * FROM public.google_sitemap_submissions ORDER BY id')).rows;
  const messages = (await client.query('SELECT * FROM public.messages ORDER BY id')).rows;
  const mpesaC2bPayments = (await client.query('SELECT * FROM public.mpesa_c2b_payments ORDER BY id')).rows;
  const mpesaPayments = (await client.query('SELECT * FROM public.mpesa_payments ORDER BY created_at,id')).rows;
  const orderNotifications = (await client.query(`
    SELECT n.ref AS order_ref, no.id, no.status, no.recipient_type, no.recipient_email,
           no.seller_id, no.success, no.error, no.sent_at
    FROM public.order_notifications no
    JOIN public.orders n ON n.id=no.order_id
    ORDER BY no.sent_at,no.id
  `)).rows;
  const reviews = (await client.query('SELECT * FROM public.reviews ORDER BY id')).rows;
  const searchLogs = (await client.query('SELECT * FROM public.search_logs ORDER BY id')).rows;
  const searchPerformanceDaily = (await client.query('SELECT * FROM public.search_performance_daily ORDER BY property,day')).rows;
  const searchPerformanceDetails = (await client.query('SELECT * FROM public.search_performance_details ORDER BY property,day,query,page')).rows;
  const searchPerformancePages = (await client.query('SELECT * FROM public.search_performance_pages ORDER BY property,day,page')).rows;
  const seoAudits = (await client.query('SELECT * FROM public.seo_audits ORDER BY id')).rows;
  const serviceCatalog = (await client.query('SELECT * FROM public.service_catalog ORDER BY slug')).rows;
  const servicePosts = (await client.query('SELECT * FROM public.service_posts ORDER BY created_at,id')).rows;
  const serviceQuotes = (await client.query('SELECT * FROM public.service_quotes ORDER BY created_at,id')).rows;
  // Mirror core stock, sales, expense and voucher ledgers used by the admin.
  const expenses = (await client.query('SELECT * FROM public.expenses ORDER BY created_at,id')).rows;
  const sales = (await client.query('SELECT * FROM public.sales ORDER BY sold_at,id')).rows;
  const stockRestocks = (await client.query('SELECT * FROM public.stock_restocks ORDER BY created_at,id')).rows;
  const lossLogs = (await client.query('SELECT * FROM public.loss_logs ORDER BY created_at,id')).rows;
  const vouchers = (await client.query('SELECT * FROM public.vouchers ORDER BY created_at,id')).rows;
  // Finance, inventory movement and voucher state must be available in the standby admin too.
  const expenses = (await client.query('SELECT * FROM public.expenses ORDER BY id')).rows;
  const sales = (await client.query('SELECT * FROM public.sales ORDER BY id')).rows;
  const stockRestocks = (await client.query('SELECT * FROM public.stock_restocks ORDER BY id')).rows;
  const lossLogs = (await client.query('SELECT * FROM public.loss_logs ORDER BY id')).rows;
  const vouchers = (await client.query('SELECT * FROM public.vouchers ORDER BY id')).rows;
  const paymentSettings = (await client.query('SELECT key,value FROM public.payment_settings ORDER BY key')).rows;
  const blogPosts = (await client.query('SELECT * FROM public.blog_posts ORDER BY slug')).rows;
  const productSlugRedirects = (await client.query('SELECT * FROM public.product_slug_redirects ORDER BY old_slug')).rows;

  if (products.length < 500 || categories.length < 20 || deliveryFees.length < 40) {
    throw new Error('Safety stop: Neon returned unexpectedly small source data (' +
      products.length + ' products, ' + categories.length + ' categories, ' + deliveryFees.length + ' delivery rows).');
  }

  // Orders edited in the Supabase emergency admin and not yet copied back to Neon keep their Supabase values.
  const pendingRefs = await pendingFailoverRefs();
  const ordersToMirror = orders.filter(row => !pendingRefs.has(row.ref));
  const skippedPendingOrders = orders.length - ordersToMirror.length;
  const pendingActions = await pendingFailoverActionKeys();
  const expensesToMirror = expenses.filter(row => !pendingActions.expenses.has(timeKey(row.created_at)));
  const salesToMirror = sales.filter(row => !pendingActions.sales.has(String(row.order_ref) + '|' + String(row.product_id))).map(({ id, ...row }) => row);
  const stockRestocksToMirror = stockRestocks.filter(row => !pendingActions.stockRestocks.has(String(row.product_id) + '|' + timeKey(row.created_at)));
  const lossLogsToMirror = lossLogs.filter(row => !pendingActions.lossLogs.has(String(row.product_id) + '|' + timeKey(row.created_at)));
  const vouchersToMirror = vouchers.filter(row => !pendingActions.vouchers.has(String(row.code)));
  const paymentSettingsToMirror = paymentSettings.filter(row => !pendingActions.paymentSettings.has(String(row.key)));
  const skippedPendingActions = {
    expenses: expenses.length - expensesToMirror.length, sales: sales.length - salesToMirror.length,
    stockRestocks: stockRestocks.length - stockRestocksToMirror.length, lossLogs: lossLogs.length - lossLogsToMirror.length,
    vouchers: vouchers.length - vouchersToMirror.length, paymentSettings: paymentSettings.length - paymentSettingsToMirror.length
  };

  const counts = {
    advertDrafts: await upsert('advert_drafts', 'id', advertDrafts),
    advertPublishAudit: await upsert('advert_publish_audit', 'id', advertPublishAudit),
    chatConversations: await upsert('chat_conversations', 'id', chatConversations),
    chatMessages: await upsert('chat_messages', 'id', chatMessages),
    clientQuotations: await upsert('client_quotations', 'id', clientQuotations),
    contentTopics: await upsert('content_topics', 'slug', contentTopics),
    googleIndexInspections: await upsert('google_index_inspections', 'url', googleIndexInspections),
    googleProductSitemapUrls: await upsert('google_product_sitemap_urls', 'url', googleProductSitemapUrls),
    googleSitemapSubmissions: await upsert('google_sitemap_submissions', 'id', googleSitemapSubmissions),
    messages: await upsert('messages', 'id', messages),
    mpesaC2bPayments: await upsert('mpesa_c2b_payments', 'id', mpesaC2bPayments),
    reviews: await upsert('reviews', 'id', reviews),
    searchLogs: await upsert('search_logs', 'id', searchLogs),
    searchPerformanceDaily: await upsert('search_performance_daily', 'property,day', searchPerformanceDaily),
    searchPerformanceDetails: await upsert('search_performance_details', 'property,day,query,page', searchPerformanceDetails),
    searchPerformancePages: await upsert('search_performance_pages', 'property,day,page', searchPerformancePages),
    seoAudits: await upsert('seo_audits', 'id', seoAudits),
    serviceCatalog: await upsert('service_catalog', 'slug', serviceCatalog),
    servicePosts: await upsert('service_posts', 'id', servicePosts),
    serviceQuotes: await upsert('service_quotes', 'id', serviceQuotes),
    expenses: await upsert('expenses', 'id', expenses),
    sales: await upsert('sales', 'id', sales),
    stockRestocks: await upsert('stock_restocks', 'id', stockRestocks),
    lossLogs: await upsert('loss_logs', 'id', lossLogs),
    vouchers: await upsert('vouchers', 'id', vouchers),
    expenses: await upsert('expenses', 'id', expensesToMirror),
    sales: 0,
    stockRestocks: await upsert('stock_restocks', 'id', stockRestocksToMirror),
    lossLogs: await upsert('loss_logs', 'id', lossLogsToMirror),
    vouchers: await upsert('vouchers', 'id', vouchersToMirror),
    paymentSettings: await upsert('payment_settings', 'key', paymentSettingsToMirror),
    blogPosts: await upsert('blog_posts', 'slug', blogPosts),
    productSlugRedirects: await upsert('product_slug_redirects', 'old_slug', productSlugRedirects),
    mpesaC2bPayments: await upsert('mpesa_c2b_payments', 'id', mpesaC2bPayments),
    categories: await upsert('categories', 'id', categories),
    sellers: await upsert('sellers', 'id', sellers),
    products: await upsert('products', 'id', products),
    productVariants: await upsert('product_variants', 'product_id,sku', productVariants),
    deliveryFees: await upsert('delivery_fees', 'county', deliveryFees),
    publishingRules: await upsert('publishing_rules', 'key', publishingRules),
    orders: 0,
    orderEvents: 0
  };
  // Upsert by unique public order reference, not UUID, so a backup-created order
  // with the same reference is reconciled to the Neon primary without changing its
  // Supabase UUID or breaking its event foreign keys.
  counts.orders = await upsert('orders', 'ref', ordersToMirror);
  // Sales reference both products and orders, so copy them after both parent sets.
  counts.sales = await upsert('sales', 'order_ref,product_id', salesToMirror);
  counts.mpesaPayments = await upsert('mpesa_payments', 'id', mpesaPayments);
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
  const notificationsWithSupabaseIds = orderNotifications
    .filter(row => supabaseOrderIds.has(row.order_ref))
    .map(row => ({ ...row, order_id: supabaseOrderIds.get(row.order_ref) }));
  counts.orderNotifications = await upsert('order_notifications', 'id', notificationsWithSupabaseIds);
  counts.skippedOrderNotifications = orderNotifications.length - notificationsWithSupabaseIds.length;
  const safeEvents = orderEvents
    .filter(event => supabaseOrderIds.has(event.order_ref))
    .map(event => ({ ...event, order_id: supabaseOrderIds.get(event.order_ref) }));
  counts.orderEvents = await upsert('order_events', 'order_ref,stage,created_at', safeEvents);
  const sequenceAdvance = await fetch(supabaseUrl + '/rest/v1/rpc/advance_admin_mirror_sequences', {
    method: 'POST',
    headers,
    body: '{}'
  });
  if (!sequenceAdvance.ok) throw new Error('Could not advance Supabase admin mirror sequences HTTP ' + sequenceAdvance.status + ': ' + (await sequenceAdvance.text()).slice(0, 600));

  const verify = await fetch(supabaseUrl +
    '/rest/v1/products?select=id&active=eq.true&limit=1', { headers: { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey, Prefer: 'count=exact' } });
  if (!verify.ok) throw new Error('Supabase verification HTTP ' + verify.status + ': ' + (await verify.text()).slice(0, 600));
  const range = verify.headers.get('content-range') || '';
  const activeCount = Number((range.split('/')[1] || '').replace('*',''));
  if (Number.isFinite(activeCount) && activeCount < 500) throw new Error('Supabase active product count unexpectedly low: ' + activeCount);

  const detail = JSON.stringify({ counts, neonProducts: products.length, neonActiveProducts: products.filter(x => x.active).length,
    neonCategories: categories.length, neonSellers: sellers.length, neonProducts: products.length,
    neonProductVariants: productVariants.length, neonDeliveryFees: deliveryFees.length, neonOrders: orders.length,
    neonOrderEvents: orderEvents.length, skippedPendingOrders, skippedPendingActions,
    neonAdminMirrorRows: {
      advertDrafts: advertDrafts.length, advertPublishAudit: advertPublishAudit.length,
      chatConversations: chatConversations.length, chatMessages: chatMessages.length,
      clientQuotations: clientQuotations.length, contentTopics: contentTopics.length,
      googleIndexInspections: googleIndexInspections.length, googleProductSitemapUrls: googleProductSitemapUrls.length,
      googleSitemapSubmissions: googleSitemapSubmissions.length, messages: messages.length,
      mpesaC2bPayments: mpesaC2bPayments.length, mpesaPayments: mpesaPayments.length,
      orderNotifications: orderNotifications.length, reviews: reviews.length, searchLogs: searchLogs.length,
      searchPerformanceDaily: searchPerformanceDaily.length, searchPerformanceDetails: searchPerformanceDetails.length,
      searchPerformancePages: searchPerformancePages.length, seoAudits: seoAudits.length,
      serviceCatalog: serviceCatalog.length, servicePosts: servicePosts.length, serviceQuotes: serviceQuotes.length,
      expenses: expenses.length, sales: sales.length, stockRestocks: stockRestocks.length,
      lossLogs: lossLogs.length, vouchers: vouchers.length,
      expenses: expenses.length, sales: sales.length, stockRestocks: stockRestocks.length,
      lossLogs: lossLogs.length, vouchers: vouchers.length, paymentSettings: paymentSettings.length,
      blogPosts: blogPosts.length, productSlugRedirects: productSlugRedirects.length, mpesaC2bPayments: mpesaC2bPayments.length
    },
    skippedOrderNotifications: counts.skippedOrderNotifications, supabaseActiveProducts: activeCount || null, fingerprint });
  await logSync(true, detail);
  console.log('Supabase catalogue mirror updated:', detail);
} catch (error) {
  await logSync(false, error.message);
  console.error(error);
  process.exitCode = 1;
} finally {
  await client.end();
}
