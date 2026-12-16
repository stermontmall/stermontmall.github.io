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
assert.match(app, /apiAllFrom\(aivenStorefrontFetch, path, pageSize, 'Aiven read-only replica'\)/);
assert.match(app, /requestJson\(aivenStorefrontFetch, path, 'Aiven read-only replica'\)/);
assert.match(app, /AIVEN_READ_GATEWAY/);
assert.doesNotMatch(app, /prisma|PRISMA/i);
assert.match(app, /Neon unavailable; trying Supabase standby/);
assert.match(app, /Neon catalogue unavailable or incomplete; trying Supabase standby/);
assert.match(app, /Supabase catalogue unavailable or incomplete; trying read-only Aiven replica/);
assert.match(app, /Catalogue provider returned an incomplete product\/category set/);
assert.match(app, /catalog-snapshot\.json/);
assert.doesNotMatch(app, /SUPABASE_SERVICE_ROLE_KEY|service_role/i);

assert.match(index, /mobile-shell\/app\.js\?v=70/);
assert.match(routeLoader, /mobile-shell\/app\.js\?v=69/);
assert.doesNotMatch(index, /mobile-shell\/app\.js\?v=68/);
assert.doesNotMatch(routeLoader, /mobile-shell\/app\.js\?v=68/);

console.log('Neon -> Supabase -> static snapshot catalogue fallback guards passed.');
