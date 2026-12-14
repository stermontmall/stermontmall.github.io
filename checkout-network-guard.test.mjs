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
assert.ok(script.includes("readWithFallback('delivery_fees?select=county,region,fee,eta,sort&active=eq.true&order=sort.asc',8000)"), 'delivery fees must fall back to Supabase with a bounded request');
assert.ok(script.includes("},20000);"), 'order submission must have a 20-second timeout');
assert.ok(script.includes("const SUPABASE_API='https://wuuufrmsngawrmgxzlfm.supabase.co/rest/v1/'"), 'checkout must know the Supabase standby endpoint');
assert.ok(script.includes("async function standbyOrder(payload)"), 'checkout must queue orders in Supabase when Neon is unavailable');
assert.ok(script.includes("if([401,402,403,429].includes(res.status))"), 'only definitive Neon rejections may trigger checkout failover');
assert.ok(script.includes("orderProvider='Supabase'"), 'checkout must identify a standby order for the customer confirmation');
assert.ok(script.includes("let orderRequestStarted=false,orderProvider='Neon';"), 'checkout must distinguish token failures from uncertain order submissions');
assert.ok(script.includes("const ambiguous=orderRequestStarted&&err&&(err.ambiguous||err.name==='AbortError'||err instanceof TypeError);"), 'network failures after starting the order POST must be treated as ambiguous');
assert.ok(script.includes("Reference: '+orderRef+'. Check https://stermontarcade.co.ke/track.html?ref='+encodeURIComponent(orderRef)"), 'ambiguous submissions must expose the generated order reference and tracking URL');
assert.equal((script.match(/fetch\(AUTH/g) || []).length, 0, 'Auth requests must use timedFetch');
assert.equal((script.match(/fetch\(API\+/g) || []).length, 0, 'Neon Data API requests must use timedFetch');

console.log('OK: checkout Auth, fee lookup and order submission are bounded; ambiguous submissions expose a tracking reference.');
