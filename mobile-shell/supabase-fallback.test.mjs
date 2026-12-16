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
assert.match(app, /apiAllFrom\(prismaStorefrontFetch, path, pageSize, 'Prisma tertiary standby'\)/);
assert.match(app, /requestJson\(prismaStorefrontFetch, path, 'Prisma tertiary standby'\)/);
assert.match(app, /PRISMA_GATEWAY/);
assert.match(app, /Neon returned an error or empty result; trying Supabase standby/);
assert.match(app, /Neon catalogue unavailable or incomplete; retrying the full catalogue from Supabase/);
assert.match(app, /Catalogue provider returned an incomplete product\/category set/);
assert.match(app, /catalog-snapshot\.json/);
assert.doesNotMatch(app, /SUPABASE_SERVICE_ROLE_KEY|service_role/i);

assert.match(index, /mobile-shell\/app\.js\?v=67/);
assert.match(routeLoader, /mobile-shell\/app\.js\?v=67/);
assert.doesNotMatch(index, /mobile-shell\/app\.js\?v=64/);
assert.doesNotMatch(routeLoader, /mobile-shell\/app\.js\?v=64/);

console.log('Neon -> Supabase -> static snapshot catalogue fallback guards passed.');
