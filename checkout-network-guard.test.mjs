import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync('checkout.html', 'utf8');
const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(match => match[1]);
const script = inlineScripts.find(source => source.includes('rpc/create_guest_order'));

assert.ok(script, 'checkout must contain its order submission script');
new vm.Script(script, { filename: 'checkout-inline.js' });

assert.ok(script.includes('function timedFetch(url,options,timeoutMs)'), 'checkout must use one bounded fetch helper');
assert.ok(html.includes('id="checkout-order-ref"'), 'checkout must show the unique order number before payment');
assert.ok(script.includes('function checkoutOrderRef()') && script.includes("sessionStorage.setItem('stm.checkout.pending'"), 'checkout must reuse the same order number after an ambiguous connection failure');
assert.ok(script.includes("sessionStorage.removeItem('stm.checkout.pending')"), 'a completed order must clear its pending reference so the next order gets a new number');
assert.ok(script.includes('We could not confirm whether order '+ 'reference') || script.includes('We could not confirm whether order '), 'ambiguous order-creation failures must tell customers to check the order reference before resubmitting');
assert.ok(script.includes("timedFetch(AUTH+'/token/anonymous',{credentials:'include'},12000)"), 'anonymous Neon Auth requests must time out after 12 seconds');
assert.ok(script.includes("},8000);"), 'primary live delivery-fee lookup must have an 8-second timeout');
assert.ok(script.includes("},20000);"), 'primary and backup order submission must have a 20-second timeout');
assert.ok(script.includes("const SUPABASE_API='https://wuuufrmsngawrmgxzlfm.supabase.co/rest/v1/'"), 'checkout must use the configured Supabase project as its independent fallback');
assert.ok(script.includes('function supabaseFetch(path,options={},timeoutMs=12000)'), 'Supabase requests must use the bounded fetch helper and the public anon key');
assert.ok(script.includes("supabaseFetch(path,{headers:{Accept:'application/json'}},10000)"), 'delivery fees must fall back to the Supabase mirror');
assert.ok(script.includes("supabaseFetch('rpc/create_guest_order'"), 'new STK orders must be created directly in Supabase, the payment source of truth');
assert.ok(script.includes("window.STM_ORDER_DATA_SOURCE='supabase'"), 'the active order data source must be observable when first fallback is used');
assert.ok(script.includes("aivenReadFetch('rest/v1/'+path"), 'delivery-fee reads must use read-only Aiven after Supabase is unavailable');
assert.doesNotMatch(script, /legacyGatewayFetch|LEGACY_GATEWAY_API/);
assert.ok(script.includes('function providerUnavailable(error)'), 'Aiven fee fallback must only be attempted for provider/network availability failures');
assert.match(script, /error\.status===402/, 'Supabase quota HTTP 402 must trigger read-only Aiven fee fallback');
assert.ok(script.includes("p_pay_code:payMode==='till'?tillCode:'STK_PENDING'"), 'Till checkout must submit the customer M-Pesa transaction code while STK checkout creates an unpaid pending order');
assert.ok(html.includes('name="payment" value="till"') && html.includes('name="payment" value="stk"'), 'checkout must present exactly the Till and Daraja STK payment choices');
assert.ok(html.includes('id="phone"') && html.includes('id="till-code"'), 'checkout must collect the customer phone number and, for Till, the M-Pesa transaction code');
assert.ok(html.includes('M-Pesa phone number'), 'the phone field must be clearly labelled for the STK payment prompt');
assert.ok(script.includes("if(pendingOrder.paymentMode==='till')") && script.includes("finishOrder(pendingOrder.ref,false)"), 'Till orders must remain pending verification and must not trigger an STK charge');
assert.ok(script.includes("finishOrder(orderRef,true)"), 'Daraja orders must only complete as paid after verified STK status');
assert.ok(script.includes("STK_API+'/stk-push'"), 'checkout must request a Daraja STK prompt');
assert.ok(script.includes("STK_API+'/status?ref='"), 'checkout must poll the authoritative Supabase-backed payment status');
assert.ok(script.includes("window.STM_ORDER_DATA_SOURCE='supabase'"), 'new STK orders must expose Supabase as their source');
assert.ok(!script.includes("API+'rpc/create_guest_order'"), 'new payment orders must not be created in Neon');
assert.equal((script.match(/fetch\(AUTH/g) || []).length, 0, 'Auth requests must use timedFetch');
assert.equal((script.match(/fetch\(API\+/g) || []).length, 0, 'Neon Data API requests must use timedFetch');

const workerSource = readFileSync('workers/mpesa-till/worker.js', 'utf8');
new vm.Script(workerSource.replace('export default', 'const worker ='), { filename: 'mpesa-worker.js' });
assert.ok(workerSource.includes("url.pathname === '/stk-push'"), 'Worker must expose STK initiation');
assert.ok(workerSource.includes("url.pathname === '/callback'"), 'Worker must expose the secured Daraja callback');
assert.ok(workerSource.includes("url.pathname === '/status'"), 'Worker must expose Supabase-backed payment status');
assert.ok(workerSource.includes('mpesa_callback_audit'), 'D1 must retain raw callback audit records');
assert.ok(workerSource.includes("'mpesa_stk_callback_worker'"), 'callbacks must be processed through the authenticated Supabase RPC');
assert.ok(workerSource.includes("'mpesa_stk_status_worker'"), 'payment status must be read through the authenticated Supabase RPC');

const trackingHtml = readFileSync('track.html', 'utf8');
const trackingScripts = [...trackingHtml.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(match => match[1]);
const trackingScript = trackingScripts.find(source => source.includes('rpc/track_order'));
assert.ok(trackingScript, 'order tracking must contain its RPC script');
new vm.Script(trackingScript, { filename: 'tracking-inline.js' });
assert.ok(trackingScript.includes('async function trackFromSupabase(ref,phone)'), 'tracking must query Supabase when Neon is unavailable or has no matching order');
assert.doesNotMatch(trackingScript, /legacyGatewayFetch|LEGACY_GATEWAY_API/);
assert.ok(trackingScript.includes('async function lookupOrder(ref,phone)'), 'tracking must have one ordered Neon-then-Supabase lookup path');
assert.ok(trackingScript.includes("if(d&&d.ok&&d.found){window.STM_ORDER_DATA_SOURCE='neon';return d}"), 'tracking must prefer an existing Neon order');
assert.ok(trackingScript.includes("window.STM_ORDER_DATA_SOURCE='supabase'"), 'tracking must identify Supabase when it serves an order');
assert.ok(trackingScript.includes('if(successes<2)'), 'tracking must stop after Neon and Supabase');
assert.ok(trackingScript.includes('timedFetch(SUPABASE_API'), 'Supabase tracking requests must be bounded');

const syncScript = readFileSync('scripts/sync-neon-to-supabase.mjs', 'utf8');
assert.ok(syncScript.includes('FROM public.orders ORDER BY created_at,ref'), 'hourly backup must mirror existing Neon orders to Supabase');
assert.ok(syncScript.includes("upsert('orders', 'ref', ordersToMirror)"), 'order mirror must reconcile by stable order reference');
assert.ok(syncScript.includes('FROM public.order_events ORDER BY created_at,order_ref'), 'order tracking history must also be mirrored');
assert.ok(syncScript.includes("upsert('order_events', 'order_ref,stage,created_at', safeEvents)"), 'order event mirroring must be idempotent');
assert.ok(syncScript.includes("Range-Unit': 'items'"), 'order UUID mapping must page beyond the first 1,000 orders');
const eventMigration = readFileSync('supabase/migrations/2026-12-14-order-event-mirror.sql', 'utf8');
assert.ok(eventMigration.includes('UNIQUE INDEX IF NOT EXISTS order_events_mirror_unique'), 'Supabase order-event mirror must have an idempotency key');

console.log('OK: STK checkout creates orders in Supabase, uses Daraja push/status polling, and preserves bounded delivery-fee failover and tracking.');
