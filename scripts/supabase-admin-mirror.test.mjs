import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sync = readFileSync('scripts/sync-neon-to-supabase.mjs', 'utf8');
const migration = readFileSync('supabase/migrations/2026-12-15-admin-data-mirror.sql', 'utf8');
const auditMigration = readFileSync('supabase/migrations/2026-12-15-admin-audit-history-mirror.sql', 'utf8');
const auditIndexFix = readFileSync('supabase/migrations/2026-12-15-admin-audit-index-conflict-fix.sql', 'utf8');
const tables = [
  'advert_drafts','advert_publish_audit','chat_conversations','chat_messages',
  'client_quotations','content_topics','google_index_inspections','google_product_sitemap_urls',
  'google_sitemap_submissions','messages','mpesa_c2b_payments','mpesa_payments',
  'order_notifications','reviews','search_logs','search_performance_daily',
  'search_performance_details','search_performance_pages','seo_audits','service_catalog',
  'service_posts','service_quotes'
];
const coreAdminTables = ['expenses','sales','stock_restocks','loss_logs','vouchers','payment_settings','blog_posts','product_slug_redirects','mpesa_c2b_payments'];

for (const table of tables) {
  assert.ok(migration.includes(`create table if not exists public.${table}`), `migration creates ${table}`);
  assert.ok(migration.includes(`alter table public.${table} enable row level security`), `RLS enabled for ${table}`);
  assert.ok(sync.includes(`public.${table}`), `sync fingerprints/reads ${table}`);
  assert.ok(sync.includes(`upsert('${table}'`), `sync upserts ${table}`);
}

assert.ok(auditMigration.includes('alter table public.admin_audit_log') && auditMigration.includes('source_event_id'), 'migration adds stable source IDs to the existing admin audit log');
assert.match(auditIndexFix, /drop index if exists public\\.admin_audit_log_source_event_id_uidx/i, 'replace the old partial index');
assert.match(auditIndexFix, /create unique index admin_audit_log_source_event_id_uidx\\s+on public\\.admin_audit_log\\s*\\(source_event_id\\)\\s*;/i, 'create a non-partial unique index inferable by PostgREST on_conflict');
assert.doesNotMatch(auditIndexFix, /where\\s+source_event_id\\s+is\\s+not\\s+null/i, 'do not use a partial index for PostgREST upsert conflict inference');
assert.ok(sync.includes("upsert('admin_audit_log', 'source_event_id'"), 'sync mirrors Neon admin audit history by stable source ID');
assert.match(sync, /advance_admin_mirror_sequences/);
assert.match(migration, /revoke all on function public\.advance_admin_mirror_sequences\(\) from public, anon, authenticated/);
assert.match(migration, /grant execute on function public\.advance_admin_mirror_sequences\(\) to service_role/);
assert.match(sync, /notificationsWithSupabaseIds[\s\S]*?order_id: supabaseOrderIds\.get\(row\.order_ref\)/);
assert.ok(sync.indexOf("counts.orders =") < sync.indexOf("counts.mpesaPayments ="), 'M-Pesa records sync after their parent orders');
assert.match(sync, /counts\.orderNotifications = await upsert\('order_notifications'/);
assert.doesNotMatch(migration, /create policy/i, 'private mirrored tables do not expose client policies');

for (const table of coreAdminTables) {
  assert.ok(sync.includes(`FROM public.${table}`), `sync fingerprints/reads ${table}`);
  assert.ok(sync.includes(`upsert('${table}'`), `sync upserts ${table}`);
}
assert.ok(sync.includes("counts.sales = await upsert('sales', 'order_ref,product_id', salesToMirror)"), 'sales uses the shared composite natural key and lets Supabase generate identity ids');
assert.ok(sync.includes('paymentSettings: paymentSettings.length'));

console.log(`Supabase admin mirror guards passed for ${tables.length} additional tables and ${coreAdminTables.length} finance/inventory tables.`);

assert.ok(sync.includes('pendingFailoverActionKeys()'), 'read pending failover outbox before mirror');
assert.ok(sync.includes('Could not read pending Supabase failover actions'), 'fail closed if outbox cannot be read');
assert.ok(sync.includes('Date.parse(value)'), 'normalize timestamp precision before matching pending outbox rows');
assert.ok(sync.includes('.map(({ id, ...row }) => row)'), 'omit Neon sales ids because Supabase sales.id is GENERATED ALWAYS');
for (const name of ['expensesToMirror','salesToMirror','stockRestocksToMirror','lossLogsToMirror','vouchersToMirror','paymentSettingsToMirror']) {
  assert.ok(sync.includes(name), name + ' protects unpushed Supabase edits');
}
for (const name of ['pendingActions.sales.has','pendingActions.stockRestocks.has','pendingActions.lossLogs.has']) {
  assert.ok(sync.includes(name), name + ' protects pending row keys');
}

console.log(`Supabase admin mirror guards passed for ${tables.length} additional tables and ${coreAdminTables.length} finance/inventory tables, including pending failover writes.`);
