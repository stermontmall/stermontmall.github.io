// Regression guard for the Neon -> Supabase -> static-snapshot storefront fallback.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync('mobile-shell/app.js', 'utf8');
const index = readFileSync('index.html', 'utf8');
const routeLoader = readFileSync('shell-route-loader.js', 'utf8');
const checkout = readFileSync('checkout.html', 'utf8');
const tracking = readFileSync('track.html', 'utf8');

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

const checkoutScript = [...checkout.matchAll(/<script>([\\s\\S]*?)<\\/script>/gi)].map(match => match[1]).find(source => source.includes('rpc/create_guest_order'));
assert.ok(checkoutScript, 'checkout must expose the order RPC handler');
assert.match(checkoutScript, /SUPABASE_PUBLIC_KEY='sb_publishable_/);
assert.match(checkoutScript, /async function standbyOrder\\(payload\\)/);
assert.match(checkoutScript, /if\\(\\[401,402,403,429\\]\\.includes\\(res\\.status\\)\\)/);
assert.match(checkoutScript, /const ambiguous=orderRequestStarted&&err&&\\(err\\.name==='AbortError'\\|\\|err instanceof TypeError\\)/);
assert.doesNotMatch(checkoutScript, /sb_secret_|service_role/i);

assert.match(tracking, /SUPABASE_PUBLIC_KEY='sb_publishable_/);
assert.match(tracking, /SUPABASE_API\\+'rpc\\/track_order'/);
assert.match(tracking, /Neon order tracking unavailable; checking Supabase standby/);
assert.doesNotMatch(tracking, /sb_secret_|service_role/i);

assert.match(index, /mobile-shell\/app\.js\?v=65/);
assert.match(routeLoader, /mobile-shell\/app\.js\?v=65/);
assert.doesNotMatch(index, /mobile-shell\/app\.js\?v=64/);
assert.doesNotMatch(routeLoader, /mobile-shell\/app\.js\?v=64/);

console.log('Supabase standby catalogue, checkout, tracking and security source guards passed.');
