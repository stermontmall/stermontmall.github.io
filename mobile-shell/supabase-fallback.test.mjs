// Regression guard for the Neon -> Supabase -> static-snapshot storefront fallback.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const app = readFileSync('mobile-shell/app.js', 'utf8');
const index = readFileSync('index.html', 'utf8');
const routeLoader = readFileSync('shell-route-loader.js', 'utf8');
const checkout = readFileSync('checkout.html', 'utf8');
const tracking = readFileSync('track.html', 'utf8');
new vm.Script(app, { filename: 'mobile-shell/app.js' });
const trackingScript = tracking.split('<script>').map(source => source.split('</script>')[0]).find(source => source.includes('rpc/track_order'));
assert.ok(trackingScript, 'tracking page must expose its tracking RPC handler');
new vm.Script(trackingScript, { filename: 'track-inline.js' });

assert.match(app, /const SUPABASE_REST = 'https:\/\/wuuufrmsngawrmgxzlfm\.supabase\.co\/rest\/v1\//);
assert.match(app, /SUPABASE_PUBLIC_KEY = 'sb_publishable_/);
assert.match(app, /async function supabaseFetch\(path\)/);
assert.match(app, /async function apiAllFrom\(fetcher, path, pageSize, source\)/);
assert.match(app, /return apiAllFrom\(supabaseFetch, path, pageSize, 'Supabase standby'\)/);
assert.match(app, /Neon is always tried first/);
assert.match(app, /catalog-snapshot\.json/);
assert.match(app, /Catalogue provider returned an incomplete product\/category set/);
assert.doesNotMatch(app, /sb_secret_/);
assert.doesNotMatch(app, /service_role/i);

const checkoutScript = checkout.split('<script>').map(source => source.split('</script>')[0]).find(source => source.includes('rpc/create_guest_order'));
assert.ok(checkoutScript, 'checkout must expose the order RPC handler');
assert.ok(checkoutScript.includes("SUPABASE_PUBLIC_KEY='sb_publishable_"), 'checkout must use the Supabase publishable key');
assert.ok(checkoutScript.includes('async function standbyOrder(payload)'), 'checkout must queue orders in Supabase');
assert.ok(checkoutScript.includes('if([401,402,403,429].includes(res.status))'), 'only definitive Neon rejections may trigger order failover');
assert.ok(checkoutScript.includes("const ambiguous=orderRequestStarted&&err&&(err.ambiguous||err.name==='AbortError'||err instanceof TypeError);"), 'uncertain Neon POSTs must not be retried automatically');
assert.ok(!/sb_secret_|service_role/i.test(checkoutScript), 'checkout must not ship privileged Supabase keys');

assert.ok(tracking.includes("SUPABASE_PUBLIC_KEY='sb_publishable_"), 'tracking must use the Supabase publishable key');
assert.ok(tracking.includes("SUPABASE_API+'rpc/track_order'"), 'tracking must query the Supabase standby');
assert.ok(tracking.includes('Neon order tracking unavailable; checking Supabase standby'), 'tracking must fail over after a Neon miss');
assert.ok(!/sb_secret_|service_role/i.test(tracking), 'tracking must not ship privileged Supabase keys');

assert.match(index, /mobile-shell\/app\.js\?v=66/);
assert.match(routeLoader, /mobile-shell\/app\.js\?v=66/);
assert.doesNotMatch(index, /mobile-shell\/app\.js\?v=64/);
assert.doesNotMatch(routeLoader, /mobile-shell\/app\.js\?v=64/);

console.log('Supabase standby catalogue, checkout, tracking and security source guards passed.');
