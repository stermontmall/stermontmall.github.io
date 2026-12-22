// Pre-publish gate for a Version 8 batch. Usage: node scripts/v8-validate-batch.mjs batch.json
// batch.json is an array of product rows (public.products column names). Exit 1 if any row fails.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const up50or99 = (n) => { for (let p = Math.ceil(n); ; p++) if (p % 50 === 0 || p % 100 === 99) return p; };
// Mirrors price_4tier() as previewed in admin-bulk.js, used only for the bands without an owner rule.
const fourTier = (c) => {
  const m = c < 20000 ? 1.30 : c < 40000 ? 1.25 : c <= 60000 ? 1.20 : 1.175;
  return Math.max(Math.round(Math.max(c * m, c * 1.15) / 50) * 50, 200);
};
export function priceFor(c) {
  if (!(c > 0)) return null;
  if (c < 100) return 450;
  if (c <= 200) return 499;
  if (c <= 300) return 999;
  if (c < 400) return fourTier(c);
  if (c <= 600) return 1300;
  if (c <= 800) return 1500;
  if (c < 1000) return fourTier(c);
  if (c <= 1200) return 2200;
  if (c <= 1500) return 2500;
  if (c < 2000) return 2999;
  if (c > 100000) return fourTier(c);
  const [, add] = [[5000, 1350], [8000, 2250], [12000, 3500], [20000, 4500], [30000, 6000], [50000, 8500], [80000, 12500], [100000, 16500]].find(([max]) => c <= max);
  return up50or99(c + add);
}

const COMPETITORS = /agro ?duka|agro ?pests|agri ?guard|pro ?capital|jumia|kilimall|cheap ?deals|cheapthings|mkulima young|mtolori|farm ?rescue|rafiki|kejani|imaginecare|agrijibu|naivas|carrefour|sokofarm|kuza ?agro|oshochem|myagrovet|dawnfarmers|kilimokona|https?:\/\/(?!(www\.)?stermontarcade\.co\.ke)/i;
export const wordCount = (s) => String(s || '').replace(/<[^>]*>|\[([^\]]*)\]\([^)]*\)/g, ' $1 ').split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length;

export function validateBatch(rows) {
  const slugs = new Set(), packs = new Set();
  return rows.map((p) => {
    const errors = [];
    if (!p.name || !p.slug) errors.push('name and slug are required');
    if (slugs.has(p.slug)) errors.push('duplicate slug in batch');
    slugs.add(p.slug);
    if (p.variant_group) {
      const key = p.variant_group + '|' + String(p.variant_label || '').toLowerCase().replace(/\s+/g, '');
      if (!p.variant_label || packs.has(key)) errors.push('pack size label missing or repeated');
      packs.add(key);
    }
    const expected = priceFor(Number(p.cost));
    if (expected === null) errors.push('no verified cost');
    else if (Number(p.price) !== expected) errors.push(`price must be ${expected}`);
    if (!p.attributes?.source_type || !p.attributes?.source_url) errors.push('cost evidence (source_type, source_url) missing');
    const words = wordCount(p.description);
    if (words < 800) errors.push(`description has ${words} words, needs 800`);
    if (!p.meta_title || p.meta_title.length >= 60) errors.push('meta title must be 1-59 characters');
    if (!p.meta_description || p.meta_description.length >= 155) errors.push('meta description must be 1-154 characters');
    if (!(p.keywords?.length >= 5 && p.keywords.length <= 8)) errors.push('needs 5-8 keywords');
    if (!p.alt_text) errors.push('alt text missing');
    if (!p.images?.length || !p.images.every((u) => u.startsWith('https://ik.imagekit.io/w6hxfnwmw/'))) errors.push('verified ImageKit photo missing');
    const visible = [p.name, p.seo_name, p.seo_title, p.meta_title, p.meta_description, p.alt_text, p.description, ...(p.keywords || [])].join('\n');
    const hit = visible.match(COMPETITORS);
    if (hit) errors.push(`competitor or source reference: ${hit[0]}`);
    return { slug: p.slug, ok: !errors.length, errors };
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const report = validateBatch(JSON.parse(readFileSync(process.argv[2], 'utf8')));
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.every((r) => r.ok) ? 0 : 1);
}
