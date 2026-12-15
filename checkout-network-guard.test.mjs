import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync('checkout.html', 'utf8');
const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(match => match[1]);
const script = inlineScripts.find(source => source.includes('rpc/create_guest_order'));

assert.ok(script, 'checkout must contain its order submission script');
new vm.Script(script, { filename: 'checkout-inline.js' });

assert.ok(script.includes('function timedFetch(url,options,timeoutMs)'), 'checkout must use one bounded fetch helper');
assert.ok(script.includes('function isNeonFailoverError(error)'), 'checkout must classify quota and connection failures before switching databases');
assert.ok(script.includes('if(!isNeonFailoverError(err))throw err;'), 'business/auth errors must not be retried against the mirror as if they were outages');
assert.ok(script.includes('if(!isNeonFailoverError(neonError))throw neonError;'), 'delivery-fee failover must be limited to quota and connection failures');
assert.ok(script.includes("timedFetch(AUTH+'/token/anonymous',{credentials:'include'},5000)"), 'anonymous Neon Auth requests must time out after 12 seconds');
assert.ok(script.includes("},5000);"), 'primary Neon delivery-fee and order requests must have a 5-second timeout');
assert.ok(script.includes("},20000);"), 'Supabase order submission must retain its bounded 20-second timeout');
assert.ok(script.includes("const SUPABASE_API='https://wuuufrmsngawrmgxzlfm.supabase.co/rest/v1/'"), 'checkout must use the configured Supabase project as its independent fallback');
assert.ok(script.includes('function supabaseFetch(path,options={},timeoutMs=12000)'), 'Supabase requests must use the bounded fetch helper and the public anon key');
assert.ok(script.includes("supabaseFetch(path,{headers:{Accept:'application/json'}},10000)"), 'delivery fees must fall back to the Supabase mirror');
assert.ok(script.includes("supabaseFetch('rpc/create_guest_order'"), 'order creation must fall back to the Supabase RPC');
assert.ok(script.includes("window.STM_ORDER_DATA_SOURCE='supabase'"), 'the active order data source must be observable when fallback is used');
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
assert.ok(trackingScript.includes('async function lookupOrder(ref,phone)'), 'tracking must have one ordered Neon-then-Supabase lookup path');
assert.ok(trackingScript.includes('function isNeonFailoverError(error)'), 'tracking must distinguish Neon outages from auth/configuration errors');
assert.ok(trackingScript.includes("timedFetch(AUTH+'/token/anonymous',{credentials:'include'},5000)"), 'Neon tracking auth must use a five-second timeout');
assert.ok(trackingScript.includes('if(!isNeonFailoverError(error))throw error'), 'tracking must not hide non-outage Neon errors');
assert.ok(trackingScript.includes('if(d&&d.ok&&d.found)return d'), 'tracking must prefer an existing Neon order');
assert.ok(trackingScript.includes('if(backup&&backup.ok&&backup.found)return backup'), 'tracking must return an order created in the Supabase failover');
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
