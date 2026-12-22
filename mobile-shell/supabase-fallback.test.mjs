// Regression guard for the Supabase -> Aiven -> published snapshot storefront path.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const app = readFileSync('mobile-shell/app.js', 'utf8');
const index = readFileSync('index.html', 'utf8');
const routeLoader = readFileSync('shell-route-loader.js', 'utf8');
new vm.Script(app, { filename: 'mobile-shell/app.js' });

assert.match(app, /async function supabaseStorefrontFetch\(path\)/);
assert.match(app, /async function aivenStorefrontFetch\(path\)/);
assert.match(app, /async function storefrontFetch\(path\)/);
assert.match(app, /async function requestJson\(fetcher, path, source\)/);
assert.match(app, /async function apiAllFrom\(fetcher, path, pageSize, source\)/);
assert.match(app, /apiAllFrom\(supabaseStorefrontFetch, path, pageSize, 'Supabase'\)/);
assert.match(app, /apiAllFrom\(aivenStorefrontFetch, path, pageSize, 'Aiven read-only replica'\)/);
assert.match(app, /requestJson\(storefrontFetch, path, 'Storefront'\)/);
assert.match(app, /AIVEN_READ_GATEWAY/);
assert.match(app, /SUPABASE_REST/);
assert.match(app, /providerUnavailable\(supabaseError\)/);
assert.match(app, /\[402, 408, 429, 502, 503, 504\]/);
assert.doesNotMatch(app, /NEON_AUTH|neonStorefrontFetch|Neon unavailable; trying Supabase/);
assert.doesNotMatch(app, /prisma|PRISMA/i);
assert.match(app, /catalog-snapshot\.json/);
assert.doesNotMatch(app, /SUPABASE_SERVICE_ROLE_KEY|service_role/i);

assert.match(index, /mobile-shell\/app\.js\?v=74/);
assert.match(routeLoader, /mobile-shell\/app\.js\?v=74/);
assert.doesNotMatch(index, /mobile-shell\/app\.js\?v=70/);
assert.doesNotMatch(routeLoader, /mobile-shell\/app\.js\?v=70/);

console.log('Supabase -> Aiven -> published snapshot catalogue fallback guards passed.');
