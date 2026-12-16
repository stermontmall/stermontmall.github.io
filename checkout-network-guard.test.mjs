import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync('checkout.html', 'utf8');
const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(match => match[1]);
const script = inlineScripts.find(source => source.includes('rpc/create_guest_order'));

assert.ok(script, 'checkout must contain its order submission script');
new vm.Script(script, { filename: 'checkout-inline.js' });

assert.ok(script.includes('function timedFetch(url,options,timeoutMs)'), 'checkout must use one bounded fetch helper');
assert.ok(script.includes("timedFetch(AUTH+'/token/anonymous',{credentials:'include'},12000)"), 'anonymous Neon Auth requests must time out after 12 seconds');
assert.ok(script.includes("},8000);"), 'primary live delivery-fee lookup must have an 8-second timeout');
assert.ok(script.includes("},20000);"), 'primary and backup order submission must have a 20-second timeout');
assert.ok(script.includes("const SUPABASE_API='https://wuuufrmsngawrmgxzlfm.supabase.co/rest/v1/'"), 'checkout must use the configured Supabase project as its independent fallback');
assert.ok(script.includes('function supabaseFetch(path,options={},timeoutMs=12000)'), 'Supabase requests must use the bounded fetch helper and the public anon key');
assert.ok(script.includes("supabaseFetch(path,{headers:{Accept:'application/json'}},10000)"), 'delivery fees must fall back to the Supabase mirror');
assert.ok(script.includes("supabaseFetch('rpc/create_guest_order'"), 'order creation must fall back to the Supabase RPC');
assert.ok(script.includes("window.STM_ORDER_DATA_SOURCE='supabase'"), 'the active order data source must be observable when first fallback is used');
assert.ok(script.includes("window.STM_ORDER_DATA_SOURCE='prisma'"), 'the active order data source must be observable when tertiary fallback is used');
assert.ok(script.includes("prismaFetch('rpc/create_guest_order'"), 'checkout must fall back to Prisma after Supabase is unavailable');
assert.ok(script.includes("prismaFetch('rest/v1/'+path"), 'delivery-fee reads must fall back to Prisma after Supabase is unavailable');
assert.ok(script.includes('function providerUnavailable(error)'), 'Prisma checkout must only be attempted for provider/network availability failures');
assert.match(script, /error\.status===402/, 'Supabase quota HTTP 402 must trigger Prisma tertiary fallback');
assert.ok(script.includes('same order reference'), 'the same order reference must be reused when switching databases');
assert.ok(script.includes("const orderRef=ref(),payload="), 'the order reference must be generated once before either database is called');
assert.equal((script.match(/fetch\(AUTH/g) || []).length, 0, 'Auth requests must use timedFetch');
assert.equal((script.match(/fetch\(API\+/g) || []).length, 0, 'Neon Data API requests must use timedFetch');

const trackingHtml = readFileSync('track.html', 'utf8');
const trackingScripts = [...trackingHtml.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(match => match[1]);
const trackingScript = trackingScripts.find(source => source.includes('rpc/track_order'));
assert.ok(trackingScript, 'order tracking must contain its RPC script');
new vm.Script(trackingScript, { filename: 'tracking-inline.js' });
assert.ok(trackingScript.includes('async function trackFromSupabase(ref,phone)'), 'tracking must query Supabase when Neon is unavailable or has no matching order');
assert.ok(trackingScript.includes('async function trackFromPrisma(ref,phone)'), 'tracking must query Prisma when both Neon and Supabase are unavailable or have no matching order');
assert.ok(trackingScript.includes('async function lookupOrder(ref,phone)'), 'tracking must have one ordered Neon-then-Supabase lookup path');
assert.ok(trackingScript.includes("if(d&&d.ok&&d.found){window.STM_ORDER_DATA_SOURCE='neon';return d}"), 'tracking must prefer an existing Neon order');
assert.ok(trackingScript.includes("window.STM_ORDER_DATA_SOURCE='supabase'"), 'tracking must identify Supabase when it serves an order');
assert.ok(trackingScript.includes("window.STM_ORDER_DATA_SOURCE='prisma'"), 'tracking must identify Prisma when it serves an order');
assert.ok(trackingScript.includes('timedFetch(SUPABASE_API'), 'Supabase tracking requests must be bounded');

const syncScript = readFileSync('scripts/sync-neon-to-supabase.mjs', 'utf8');
assert.ok(syncScript.includes('FROM public.orders ORDER BY created_at,ref'), 'hourly backup must mirror existing Neon orders to Supabase');
assert.ok(syncScript.includes("upsert('orders', 'ref', ordersToMirror)"), 'order mirror must reconcile by stable order reference');
assert.ok(syncScript.includes('FROM public.order_events ORDER BY created_at,order_ref'), 'order tracking history must also be mirrored');
assert.ok(syncScript.includes("upsert('order_events', 'order_ref,stage,created_at', safeEvents)"), 'order event mirroring must be idempotent');
assert.ok(syncScript.includes("Range-Unit': 'items'"), 'order UUID mapping must page beyond the first 1,000 orders');
const eventMigration = readFileSync('supabase/migrations/2026-12-14-order-event-mirror.sql', 'utf8');
assert.ok(eventMigration.includes('UNIQUE INDEX IF NOT EXISTS order_events_mirror_unique'), 'Supabase order-event mirror must have an idempotency key');

console.log('OK: checkout fees/orders and order tracking have bounded Neon-first, Supabase-fallback paths.');
