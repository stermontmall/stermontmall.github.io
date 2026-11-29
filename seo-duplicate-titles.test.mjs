import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const overrides = JSON.parse(readFileSync('seo-overrides.json', 'utf8'));
const singles = overrides['raid-odourless-electric-liquid-mosquito-killer-refill-22ml'];
const cartons = overrides['raid-odourless-electric-liquid-vaporizer-refill-22ml'];
assert.ok(singles && cartons, 'both Raid 22ml refill formats need explicit SEO overrides');
assert.notEqual(singles.title, cartons.title, 'single bottle and 12-pack must not share a page title');
assert.notEqual(singles.desc, cartons.desc, 'single bottle and 12-pack must not share a meta description');
for (const item of [singles, cartons]) {
  assert.ok(item.title.length <= 60, 'SEO title should fit the 60-character target');
  assert.ok(item.desc.length <= 155, 'meta description should fit the 155-character target');
}
console.log('Duplicate Raid refill metadata tests passed.');
