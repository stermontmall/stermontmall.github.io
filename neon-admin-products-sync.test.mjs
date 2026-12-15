import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync('neon-admin-products.html', 'utf8');
const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];
assert.ok(script, 'Product Studio module script exists');
new vm.Script(script.replace(/^import .*?;\s*/gm, ''), { filename: 'neon-admin-products.html' });

assert.match(html, /id="githubRefreshCard"/);
assert.match(html, /id="ghToken" type="password"/);
assert.match(html, /Contents read\/write/);
assert.match(script, /ghToken=""/);
assert.match(script, /async function gh\(path,opts=\{\}\)/);
assert.match(script, /gh\("\/dispatches",[\s\S]*?event_type:"catalog-changed"/);
assert.match(script, /function queueCatalogChanged\(\)/);
assert.match(script, /setTimeout\([\s\S]*?30000\)/);
assert.match(script, /async function saveImages[\s\S]*?queueCatalogChanged\(\)/);
assert.match(script, /addEventListener\("submit",[\s\S]*?queueCatalogChanged\(\)/);
assert.match(script, /async function dispatchCatalogChanged\(\)/);
assert.doesNotMatch(script, /localStorage|sessionStorage/);

console.log('Product Studio queues catalog-changed after product and photo edits; token remains memory-only.');
