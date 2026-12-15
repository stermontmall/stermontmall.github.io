// Regression guard for the Neon -> Supabase -> static-snapshot storefront fallback.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const app = readFileSync('mobile-shell/app.js', 'utf8');
const index = readFileSync('index.html', 'utf8');
const routeLoader = readFileSync('shell-route-loader.js', 'utf8');
new vm.Script(app, { filename: 'mobile-shell/app.js' });

assert.match(app, /async function neonStorefrontFetch\(path\)/);
assert.match(app, /async function supabaseStorefrontFetch\(path\)/);
assert.match(app, /async function requestJson\(fetcher, path, source\)/);
assert.match(app, /async function apiAllFrom\(fetcher, path, pageSize, source\)/);
assert.match(app, /apiAllFrom\(supabaseStorefrontFetch, path, pageSize, 'Supabase standby'\)/);
assert.match(app, /Neon quota\/connection failure; trying Supabase standby/);
assert.match(app, /Neon catalogue quota\/connection failure; retrying the full catalogue from Supabase/);
assert.match(app, /Catalogue provider returned an incomplete product\/category set/);
assert.match(app, /catalog-snapshot\.json/);
assert.match(app, /function shouldFailover\(error\)/);
assert.match(app, /catalogP = live\(\)\.then/);
assert.ok(app.indexOf('const snap = () =>') < app.indexOf('catalogP = live()'), 'static snapshot fallback is defined before the live-first load is started');
assert.ok(app.indexOf('catalogP = live()') < app.indexOf('return snap();'), 'live Neon/Supabase catalogue is attempted before the static snapshot is used');
assert.match(app, /rows.length < 500/);
assert.doesNotMatch(app, /SUPABASE_SERVICE_ROLE_KEY|service_role/i);

assert.match(index, /mobile-shell\/app\.js\?v=68/);
assert.match(routeLoader, /mobile-shell\/app\.js\?v=68/);
assert.doesNotMatch(index, /mobile-shell\/app\.js\?v=64/);
assert.doesNotMatch(routeLoader, /mobile-shell\/app\.js\?v=64/);

console.log('Neon -> Supabase -> static snapshot catalogue fallback guards passed.');
