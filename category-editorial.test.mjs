import assert from 'node:assert/strict';
import { buildCategoryIntro, buildCategoryFaq } from './category-editorial.mjs';
import { buildPestServiceCrosslink } from './pest-service-crosslinks.mjs';

const priorityCategories = [
  { name: 'Pest Control & Fumigation', slug: 'pest-control-fumigation', items: [{name:'Termidor 96 SC'},{name:'Bedlam 200SL'}] },
  { name: 'Bed Bug Killers', slug: 'bed-bug-killers', items: [{name:'Bedlam 200SL'},{name:'Promax 20 EC'}] },
  { name: 'Termite Control', slug: 'termite-control', items: [{name:'Premise 200 SC'},{name:'Termidor 96 SC'}] },
  { name: 'Insect Light Traps & UV Lamps', slug: 'insect-light-traps-uv-lamps', items: [{name:'Catchmaster Vector UV Fly Light Trap'}] },
  { name: 'Rodent Control', slug: 'rodent-control', items: [{name:'Bayer Baraki Pellets'}] }
];

for (const category of priorityCategories) {
  const intro = buildCategoryIntro(category, 'Compare products for Kenyan homes and businesses.');
  const words = intro.split(/\s+/).filter(Boolean);
  assert.ok(words.length >= 150 && words.length <= 165, category.name + ' introduction should be 150–165 words');
  if (category.slug === 'insect-light-traps-uv-lamps') assert.match(intro, /food-safety|glueboard/i, category.name + ' introduction should include hotel and food-premises guidance');
  else assert.match(intro, /PCPB registration|PCPB/i, category.name + ' introduction should include Kenyan label guidance');
  const faq = buildCategoryFaq(category, []);
  assert.equal(faq.length, 4, category.name + ' must expose exactly four FAQs');
  assert.ok(faq.every(([q,a]) => q && a), category.name + ' FAQs must be complete');
}
console.log('Priority Kenyan category introductions and FAQ tests passed.');

const serviceLinkCases = [
  ['bed-bug-killers', '/services/bed-bug-fumigation-nairobi.html', '/services/pests/bed-bugs.html', '/services/pests/termites.html'],
  ['termite-control', '/services/termite-control-services-kenya.html', '/services/pests/termites.html', '/services/pests/bed-bugs.html'],
  ['cockroach-ant-killers', '/services/cockroach-fumigation-nairobi.html', '/services/pests/cockroaches.html', '/services/pests/termites.html'],
  ['rodent-control', '/services/rodent-control-nairobi-kenya.html', '/services/pests/rodents.html', '/services/pests/bed-bugs.html'],
  ['mosquito-fly-control', '/services/pests/mosquitoes.html', '/services/pests/flies.html', '/services/pests/termites.html']
];
for (const [slug, first, second, unrelated] of serviceLinkCases) {
  const html = buildPestServiceCrosslink(slug);
  assert.ok(html.includes('href="' + first + '"'), slug + ' should link to its relevant service');
  assert.ok(html.includes('href="' + second + '"'), slug + ' should link to its relevant pest guide');
  assert.ok(!html.includes('href="' + unrelated + '"'), slug + ' must not link to an unrelated pest page');
}
const generalLinks = buildPestServiceCrosslink('pest-control-fumigation');
assert.ok(generalLinks.includes('/services/pest-control-fumigation-nairobi.html'));
assert.ok(generalLinks.includes('/services/pests/'));
const fallbackLinks = buildPestServiceCrosslink('other-pest-category');
assert.ok(fallbackLinks.includes('/services/'));
assert.ok(fallbackLinks.includes('/services/pests/'));
console.log('Pest category service links stay relevant to category intent.');

const commercialLinks = buildPestServiceCrosslink('fumigation-chemicals');
for (const slug of [
  'k-othrine-wg-250-insecticide-20-g',
  'indoking-300sc-insecticide-1-litre',
  'navigator-100sc-20ml',
  'bedlam-200sl-insecticide-100ml',
  'goliath-gel-35g'
]) assert.ok(commercialLinks.includes('https://stermontarcade.co.ke/p/' + slug + '.html'), slug + ' must have an absolute canonical product link');
for (const place of ['Westlands', 'Kilimani', 'Karen', 'Kileleshwa', 'Lavington', 'Embakasi', 'Kasarani', 'Mombasa', 'Kisumu', 'Nakuru', 'Eldoret', 'Kitale', 'all 47 counties', 'Sarit Centre', '+254 789 514 060']) {
  assert.ok(commercialLinks.toLowerCase().includes(place.toLowerCase()), 'commercial cross-links must include ' + place);
}
const rodentLinks = buildPestServiceCrosslink('rodent-control');
assert.ok(!rodentLinks.includes('goliath-gel-35g'), 'cockroach gel must not be promoted in rodent-control content');
console.log('Commercial pest cross-links include verified product pages, Nairobi enquiry areas and nationwide delivery information.');
