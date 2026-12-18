import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import mpesaWorker from './workers/mpesa-till/worker.js';

const html = readFileSync('checkout.html', 'utf8');
const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(match => match[1]);
const script = inlineScripts.find(source => source.includes("STK_API+'/order'"));

assert.ok(script, 'checkout must contain its order submission script');
assert.ok(script.includes("window.parent.postMessage({stmCheckout:'closed'},location.origin)") && script.includes("else{location.assign('/')}"), 'checkout Home closes the embedded shell or returns standalone visits to the storefront');
new vm.Script(script, { filename: 'checkout-inline.js' });

assert.ok(script.includes('function timedFetch(url,options,timeoutMs)'), 'checkout must use one bounded fetch helper');
assert.ok(html.includes('id="checkout-order-ref"'), 'checkout must show the unique order number before payment');
assert.ok(script.includes('function checkoutOrderRef()') && script.includes("sessionStorage.setItem('stm.checkout.pending'"), 'checkout must reuse the same order number after an ambiguous connection failure');
assert.ok(script.includes("if(!clean.length){try{sessionStorage.removeItem('stm.checkout.pending')}catch{}return null}"), 'an empty cart must not generate or keep an order number');
assert.ok(script.includes('if(pendingOrder&&pendingOrder.customPayment){') && script.includes('A special payment is still being confirmed.'), 'shop checkout must never reuse or poll a special-payment order');
assert.ok(script.includes('Your shop order payment is still being confirmed.'), 'a special payment must not overwrite a shop order that is awaiting payment');
assert.ok(script.includes("sessionStorage.removeItem('stm.checkout.pending')"), 'a completed order must clear its pending reference so the next order gets a new number');
assert.ok(script.includes("'We could not confirm whether order '+reference") && script.includes('Do not submit a second order yet.'), 'ambiguous order-creation failures must tell customers to check the order reference before resubmitting');
assert.ok(!script.includes('AUTH+') && !script.includes('token()'), 'checkout must no longer depend on Neon Auth');
assert.ok(script.includes("},10000);"), 'primary Supabase delivery-fee lookup must have a 10-second timeout');
assert.ok(script.includes("},20000);"), 'primary and backup order submission must have a 20-second timeout');
assert.ok(script.includes("const SUPABASE_API='https://wuuufrmsngawrmgxzlfm.supabase.co/rest/v1/'"), 'checkout must use the configured Supabase project as its independent fallback');
assert.ok(script.includes('function supabaseFetch(path,options={},timeoutMs=12000)'), 'Supabase requests must use the bounded fetch helper and the public anon key');
assert.ok(script.includes("supabaseFetch(path,{headers:{Accept:'application/json'}},10000)"), 'Supabase must be the primary delivery-fee source');
assert.ok(script.includes("timedFetch(STK_API+'/order'"), 'new orders must be created through the Worker database failover router');
assert.ok(script.includes("window.STM_ORDER_DATA_SOURCE=order.source||'supabase'"), 'the actual order database source must be observable');
assert.ok(script.includes("aivenReadFetch('rest/v1/'+path"), 'delivery-fee reads must use read-only Aiven after Supabase is unavailable');
assert.doesNotMatch(script, /legacyGatewayFetch|LEGACY_GATEWAY_API/);
assert.ok(script.includes('function providerUnavailable(error)'), 'Aiven fee fallback must only be attempted for provider/network availability failures');
assert.match(script, /\[402,408,429,502,503,504\]\.includes\(status\)/, 'only genuine Supabase quota and availability statuses must trigger read-only Aiven fee fallback');
assert.ok(script.includes("sqlState.startsWith('08')") && script.includes("body.code"), 'checkout recognizes PostgreSQL connection/resource SQLSTATEs from Supabase errors');
assert.ok(script.includes("p_pay_code:payMode==='till'?tillCode:'STK_PENDING'"), 'Till checkout must submit the customer M-Pesa transaction code while STK checkout creates an unpaid pending order');
assert.ok(html.includes('name="payment" value="till"') && html.includes('name="payment" value="stk"'), 'checkout must present exactly the Till and Daraja STK payment choices');
assert.ok(html.includes('id="phone"') && html.includes('id="till-code"'), 'checkout must collect the customer phone number and, for Till, the M-Pesa transaction code');
assert.ok(html.includes('M-Pesa phone number'), 'the phone field must be clearly labelled for the STK payment prompt');
assert.ok(script.includes("if(pendingOrder.paymentMode==='till')") && script.includes("finishOrder(pendingOrder.ref,false)"), 'Till orders must remain pending verification and must not trigger an STK charge');
assert.ok(script.includes("finishOrder(orderRef,true)"), 'Daraja orders must only complete as paid after verified STK status');
assert.ok(script.includes("STK_API+'/stk-push'"), 'checkout must request a Daraja STK prompt');
assert.ok(script.includes("STK_API+'/status?ref='"), 'checkout must poll the authoritative Supabase-backed payment status');
assert.ok(script.includes("STK_API+'/stk-query'") && script.includes("query.paid===true"), 'a 1037 timeout must query the same CheckoutRequestID before offering another prompt and must honor verified late success');
assert.ok(script.includes("sessionStorage.setItem(stkPushAttemptKey,'1')") && script.includes("sessionStorage.getItem(stkPushAttemptKey)==='1'"), 'an ambiguous STK request must never be sent a second time, including after reload');
assert.ok(script.includes("sessionStorage.setItem('stm.checkout.order'") && script.includes("sessionStorage.removeItem('stm.checkout.order')"), 'a created order and its checkout ID must survive a page reload without creating a duplicate order');
assert.ok(html.includes('#wa-float,#wa-float-2,[id^="wa-float"]{display:none!important;visibility:hidden!important;pointer-events:none!important}'), 'all floating WhatsApp controls must be hidden on checkout so they cannot cover the sticky payment bar');
assert.ok(script.includes("The M-PESA prompt timed out on your phone. Keep your screen unlocked and tap 'Try M-PESA again', or pay manually to Till 7404546."), 'Safaricom 1037 must show the exact helpful retry and manual Till guidance');
const analyticsSource = readFileSync('analytics.js', 'utf8');
assert.ok(analyticsSource.includes('admin|upload-photos|checkout'), 'global floating WhatsApp widget must not be injected on checkout');
assert.ok(script.includes("window.STM_ORDER_DATA_SOURCE=order.source||'supabase'"), 'new orders must expose whether Supabase or Aiven created them');
assert.ok(!script.includes("API+'rpc/create_guest_order'"), 'new payment orders must not be created in Neon');
assert.equal((script.match(/fetch\(AUTH/g) || []).length, 0, 'Auth requests must use timedFetch');
assert.equal((script.match(/fetch\(API\+/g) || []).length, 0, 'Neon Data API requests must use timedFetch');

const workerSource = readFileSync('workers/mpesa-till/worker.js', 'utf8');
new vm.Script(workerSource.replace('export default', 'const worker ='), { filename: 'mpesa-worker.js' });
assert.ok(workerSource.includes("url.pathname === '/stk-push'"), 'Worker must expose STK initiation');
assert.ok(workerSource.includes('url.pathname === "/callback"'), 'Worker must expose the secured Daraja callback');
assert.ok(workerSource.includes('url.pathname === "/status"'), 'Worker must expose failover-backed payment status');
assert.ok(workerSource.includes('url.pathname === "/stk-query" && request.method === "POST"'), 'Worker must expose the non-charging Daraja STK query reconciliation endpoint');
assert.ok(workerSource.includes("resultCode === 0 && (!receipt || paidAmount == null)"), 'STK query success without a unique receipt must wait for the callback rather than mark an order paid');
assert.ok(workerSource.includes('"Access-Control-Allow-Headers": "Content-Type, Authorization"'), 'Worker preflight must allow content-type and authorization headers');
assert.ok(workerSource.includes('"Access-Control-Allow-Methods": "GET, POST, OPTIONS"'), 'Worker must advertise supported CORS methods');
assert.ok(workerSource.includes('"https://stermontarcade.co.ke", "https://www.stermontarcade.co.ke"'), 'Worker must allow both canonical and www storefront origins');
assert.ok(workerSource.includes('return preflight(origin)'), 'Worker must answer allowed OPTIONS requests with a dedicated preflight response');
assert.ok(workerSource.includes('}, status, origin);'), 'Worker upstream error responses must retain CORS headers and safe status classification');
assert.ok(workerSource.includes('mpesa_callback_audit') && workerSource.includes('INSERT OR IGNORE INTO mpesa_callback_audit'), 'D1 must append raw callback audit records before database processing');
assert.ok(workerSource.includes('mpesa_callback_queue') && workerSource.includes('replayQueuedCallbacks'), 'D1 must retain and retry callbacks that cannot be committed during an outage');
assert.ok(workerSource.includes('AIVEN_PAYMENT') && workerSource.includes('create_guest_order'), 'the Worker must route checkout creation through the private Aiven fallback');
assert.ok(workerSource.includes('"mpesa_stk_callback_worker"') && workerSource.includes('rpcWithFailover'), 'callbacks must fail over between authenticated Supabase and private Aiven RPCs');
assert.ok(workerSource.includes('"mpesa_stk_status_worker"') && workerSource.includes('rpcWithFailover'), 'payment status must fail over between Supabase and Aiven');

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
const lateCallbackMigration = readFileSync('supabase/migrations/2026-12-16-allow-late-stk-success.sql', 'utf8');
assert.ok(lateCallbackMigration.includes("IF v_req.status = 'SUCCESS'") && lateCallbackMigration.includes("IF v_req.status IN ('FAILED','CANCELLED','TIMEOUT')"), 'late success may recover negative terminal results while successful callbacks remain idempotent');
assert.ok(lateCallbackMigration.includes("upper(btrim(coalesce(r.mpesa_receipt_number,'')))=v_receipt"), 'late callback recovery must reject a receipt already used by another STK request');
const eventMigration = readFileSync('supabase/migrations/2026-12-14-order-event-mirror.sql', 'utf8');
assert.ok(eventMigration.includes('UNIQUE INDEX IF NOT EXISTS order_events_mirror_unique'), 'Supabase order-event mirror must have an idempotency key');

const corsEnv = { ALLOWED_ORIGIN: 'https://stermontarcade.co.ke', CALLBACK_SECRET: 'test-secret' };
async function workerRequest(path, method = 'GET', origin = 'https://stermontarcade.co.ke', extra = {}) {
  return mpesaWorker.fetch(new Request('https://mpesa-till.stermontarcade.workers.dev' + path, {
    method,
    headers: { Origin: origin, ...extra }
  }), corsEnv);
}
const preflight = await workerRequest('/stk-push', 'OPTIONS', 'https://stermontarcade.co.ke', {
  'Access-Control-Request-Method': 'POST',
  'Access-Control-Request-Headers': 'content-type,authorization'
});
assert.equal(preflight.status, 204, 'allowed STK preflight must succeed');
assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), 'https://stermontarcade.co.ke');
assert.equal(preflight.headers.get('Access-Control-Allow-Methods'), 'GET, POST, OPTIONS');
assert.equal(preflight.headers.get('Access-Control-Allow-Headers'), 'Content-Type, Authorization');
const wwwPreflight = await workerRequest('/stk-push', 'OPTIONS', 'https://www.stermontarcade.co.ke');
assert.equal(wwwPreflight.status, 204, 'www storefront origin must be allowed');
for (const [path, method, expected] of [
  ['/status', 'GET', 400],
  ['/callback?secret=wrong', 'POST', 403],
  ['/not-a-route', 'GET', 404],
  ['/stk-push', 'POST', 503]
]) {
  const response = await workerRequest(path, method);
  assert.equal(response.status, expected, path + ' must preserve its real HTTP status');
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), 'https://stermontarcade.co.ke', path + ' error response must retain CORS');
}
const denied = await workerRequest('/status', 'GET', 'https://attacker.example');
assert.equal(denied.status, 403, 'unapproved origins must be rejected');
assert.equal(denied.headers.get('Access-Control-Allow-Origin'), null, 'unapproved origins must not receive CORS permission');

console.log('OK: checkout routes orders through failover; STK push, callback, status and D1 replay preserve payment safety and CORS.');
