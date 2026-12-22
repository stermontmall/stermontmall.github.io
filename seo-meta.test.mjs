// Run: node seo-meta.test.mjs   (no dependencies)
import assert from 'node:assert/strict';
import { pdpBadges, pdpHeadings, pdpH1, pdpTagline, pdpTitle, pdpDescription, catTitle, catDescription, powerWord, productType, hasLeadWord, buyName, isGenuine, pdpVariantUrl, fitStoredTitle, fitCategoryTitle, fitCategoryDescription, TITLE_MAX, DESC_MIN, DESC_MAX } from './seo-meta.mjs';

const names = [
  'Bazooka 18EC Insecticide (1L)', 'Bazooka 18EC', 'Duduthrin 1.75EC Insecticide 1 Litre', 'Roundup Turbo 500ml',
  'Ridomil Gold MZ 68 WG Fungicide 1kg', 'Cypermethrin 10% EC Commercial Pest Control Concentrate 5 Litres',
  'Sumithion Bed Bug Killer Spray', 'Ultimate Rat Bait Blocks 500g Heavy Duty Rodent Control Station Pack',
  'Samsung Galaxy A15 128GB', 'Hotpoint Microwave 20L', 'DAP Fertilizer 50kg', 'Original Duduthrin 1.75EC 250ml',
  'Powerful Termite Killer 1L', 'A', 'Kitchen Storage Container Set of 12 Pieces With Lids Large'
];
const ctxs = [
  { catSlug: 'crop-insecticides', brand: 'Twiga' }, { catSlug: 'herbicides' }, { catSlug: 'bed-bug-killers' },
  { catSlug: 'rodent-control' }, { catSlug: 'fertilizers' }, { catSlug: 'smartphones', brand: 'Samsung' },
  { catSlug: 'kitchen', brand: 'Stermont Arcade' }, {}
];
const cats = [['Crop Insecticides', 'crop-insecticides'], ['Bed Bug Killers', 'bed-bug-killers'], ['Smartphones', 'smartphones'],
  ['Adjuvants & Growth Regulators', 'adjuvants-growth-regulators'], ['Home & Kitchen Appliances', 'home-kitchen']];

let n = 0;
for (const name of names) for (const ctx of ctxs) {
  const t = pdpTitle(name, ctx), d = pdpDescription(name, ctx); n += 2;
  assert.ok(t.length <= TITLE_MAX, `title ${t.length}: ${t}`);
  assert.ok(d.length >= DESC_MIN, `desc below 145 characters (${d.length}): ${d}`);
  assert.ok(d.length <= DESC_MAX, `desc ${d.length}: ${d}`);
  assert.ok(/Price in Kenya/.test(t), `title lacks Price in Kenya: ${t}`);
  assert.ok(!/^Buy /i.test(t), `title must not start with Buy (owner rule 2026-10-30): ${t}`);
  assert.ok(/M-Pesa/.test(d) && /Kenya/.test(d), `desc lacks M-Pesa/Kenya: ${d}`);
  assert.ok(!/PCPB/i.test(t + d), `PDP must not claim PCPB: ${t} | ${d}`);
  assert.ok(!/(#1|top-rated|guaranteed|certified)/i.test(t + d), `unverifiable claim: ${t} | ${d}`);
  assert.ok(!/\b(\w+(?:-\w+)?) \1\b/i.test(t), `repeated word: ${t}`);
  assert.equal(t, pdpTitle(name, ctx), 'title must be deterministic');
  const h = pdpH1(name, ctx), tg = pdpTagline(ctx); n += 3;
  assert.ok(!/\b(\w+(?:-\w+)?) \1\b/i.test(h), `repeated word in H1: ${h}`);
  assert.ok(/M-Pesa checkout/.test(tg) && /47 counties/.test(tg) && !/(#1|top-rated|guaranteed|certified)/i.test(h + tg), `bad tagline/H1: ${h} | ${tg}`);
  assert.ok(h.startsWith('Buy '), `H1 must start with Buy: ${h}`); n++;
  assert.ok(h.endsWith(name.replace(/\s+/g, ' ').trim()), `H1 must keep the full product name: ${h}`);
  // Modifiers: every title and H1 carries Original / a power word (a name that already starts with a lead word carries its own),
  // and Original in the H1 is never claimed for an unknown-brand general product.
  const MOD = /\b(Original|Powerful|Top-Quality|Premium|Reliable|Proven|Effective|High-Potency|Heavy-Duty|Fast-Acting|Long-Lasting|Quality|Top|Best|Genuine)\b/;
  assert.ok(hasLeadWord(name) || (MOD.test(t) && MOD.test(h)), `title/H1 lacks a modifier: ${t} | ${h}`); n += 2;
  assert.ok(isGenuine(ctx) || !/^Buy Original\b/.test(h) || /^Original\b/i.test(name), `Original claimed where not true: ${h}`);
}
const specific = pdpDescription('Sample Product', { catSlug: 'smartphones' }, 'Designed for use on suitable surfaces. Check the label and follow the supplied instructions.');
assert.ok(specific.length >= DESC_MIN && specific.length <= DESC_MAX && specific.includes('Designed for use'), `catalogue detail missing: ${specific}`);
assert.ok(specific.includes('M-Pesa') && specific.includes('nationwide delivery'), `Kenya purchase context missing: ${specific}`);
assert.ok(!specific.includes('..'), `meta description contains duplicate punctuation: ${specific}`);
assert.notEqual(specific, pdpDescription('Sample Product', { catSlug: 'smartphones' }), 'product-specific copy should differ from generic fallback');
n += 4;

// Long product sentences must not be clipped into a broken fragment in Google snippets.
const longFact = pdpDescription('Infinix Smart 20, 4GB RAM, 128GB', { catSlug: 'smartphones' },
  'This Infinix Smart 20 listing is the 4GB RAM and 128GB storage configuration. It shares the model display and battery specification.');
assert.ok(longFact.length >= DESC_MIN && longFact.length <= DESC_MAX);
assert.ok(!/storage…\./i.test(longFact), `meta description contains a cut-off product fact: ${longFact}`);
assert.ok(longFact.includes('M-Pesa') && longFact.includes('nationwide delivery'));
assert.ok(!longFact.includes('…'), `product snippet must not end in a clipped fact: ${longFact}`);
n += 4;

// Real catalogue-style snippets must retain complete product facts rather than clipping them mid-sentence.
for (const [name, ctx, source, expected] of [
  ['Actraz 12.5% EC Acaricide 500ml', { catSlug: 'veterinary-drugs' }, 'Actraz 12.5% EC is an amitraz-based veterinary acaricide for tick control on cattle. Dilute and apply strictly according to the product label.', /amitraz-based veterinary acaricide/i],
  ['Aico 4-Stroke 20L Mist Blower Sprayer', { catSlug: 'sprayers-equipment' }, 'The Aico 4-Stroke Mist Blower Sprayer is a petrol-powered mist blower. The listing identifies a four-stroke engine and a 20-litre spray-solution tank.', /four-stroke engine|20-litre spray-solution tank/i],
  ['Atom Insecticide 50ml', { catSlug: 'crop-insecticides' }, 'Atom 50ml is a small insecticide pack listed for sucking and chewing pests including aphids, whiteflies, thrips, caterpillars and leaf miners.', /small insecticide pack|sucking and chewing pests/i]
]) {
  const d = pdpDescription(name, ctx, source);
  assert.ok(d.length >= DESC_MIN && d.length <= DESC_MAX, `snippet length ${d.length}: ${d}`);
  assert.ok(!d.includes('…'), `snippet contains clipped text: ${d}`);
  assert.match(d, expected, `snippet lost product-specific facts: ${d}`);
  assert.ok(d.endsWith('delivery.'), `snippet must end cleanly: ${d}`);
  n += 4;
}

// Longer labels such as aerosol cans and square-metre cut packs must also stay distinct.
const bolt280Title = pdpTitle('Bolt Lemon Fresh 280ml Can', { catSlug: 'pest-control-fumigation' });
const bolt400Title = pdpTitle('Bolt Lemon Fresh 400ml Can', { catSlug: 'pest-control-fumigation' });
const net5Title = pdpTitle('Kitchen Garden Insect Netting 5m²', { catSlug: 'farm-garden-tools' });
const net10Title = pdpTitle('Kitchen Garden Insect Netting 10m²', { catSlug: 'farm-garden-tools' });
assert.notEqual(bolt280Title, bolt400Title, 'aerosol can sizes must have distinct SEO titles');
assert.notEqual(net5Title, net10Title, 'square-metre packs must have distinct SEO titles');
n += 4;

// Different pack sizes in a shared product family must keep distinct search snippets.
const ampligoCtx = { catSlug: 'crop-insecticides', brand: 'Syngenta' };
const ampligo100Title = pdpTitle('Ampligo 150 ZC 100 ml', ampligoCtx);
const ampligo1LTitle = pdpTitle('Ampligo 150 ZC 1 litre', ampligoCtx);
const ampligo100Desc = pdpDescription('Ampligo 150 ZC 100 ml', ampligoCtx);
const ampligo1LDesc = pdpDescription('Ampligo 150 ZC 1 litre', ampligoCtx);
assert.notEqual(ampligo100Title, ampligo1LTitle, 'pack sizes must have distinct SEO titles');
assert.notEqual(ampligo100Desc, ampligo1LDesc, 'pack sizes must have distinct SEO descriptions');
assert.ok(/100\s*ml/i.test(ampligo100Title) && /1\s*l/i.test(ampligo1LTitle), 'pack size must remain in each title');
assert.ok(ampligo100Desc.length >= DESC_MIN && ampligo100Desc.length <= DESC_MAX);
assert.ok(ampligo1LDesc.length >= DESC_MIN && ampligo1LDesc.length <= DESC_MAX);
n += 6;

const decimalHeading = pdpDescription('Romectin 1.8 EC 250ml', { catSlug: 'crop-insecticides' },
  '## Romectin 1.8 EC 250ml Price in Kenya\n\nRomectin 1.8 EC is an abamectin-based insecticide and miticide supplied in a 250ml pack. It is used where mites and leaf miners are a concern.');
assert.ok(decimalHeading.length >= DESC_MIN && decimalHeading.length <= DESC_MAX);
assert.ok(decimalHeading.includes('abamectin-based insecticide'), `decimal product fact missing: ${decimalHeading}`);
assert.ok(!decimalHeading.includes('8 EC is an'), `decimal product name was split: ${decimalHeading}`);
assert.ok(!/Price in Kenya.*Price in Kenya/.test(decimalHeading), `heading leaked into snippet: ${decimalHeading}`);
n += 4;

// Heading labels at the start of catalogue descriptions must not leak into Google snippets.
// Skip a generic "Buy ..." opening and use the first factual sentence instead.
for (const [name, ctx, source] of [
  ['Livergen Plus Poultry Liver Tonic (500ml)', { catSlug: 'veterinary-drugs' }, 'PRODUCT OVERVIEW Buy Livergen Plus Poultry Liver Tonic (500ml) online in Kenya. Livergen Plus for chicken and poultry is a 500 ml herbal liver tonic for use in drinking water according to the product label.'],
  ['Nilzan Plus Drench', { catSlug: 'veterinary-drugs' }, 'PRODUCT OVERVIEW Buy Nilzan Plus Drench 1 Litre online in Kenya. Nilzan Plus is a combined fluke and roundworm drench for cattle, sheep and goats.']
]) {
  const d = pdpDescription(name, ctx, source);
  assert.ok(!/PRODUCT OVERVIEW/i.test(d), `heading label leaked into snippet: ${d}`);
  assert.ok(!/Buy .*Kenya: Buy/i.test(d), `repeated Buy phrase in snippet: ${d}`);
  assert.ok(d.length >= DESC_MIN && d.length <= DESC_MAX);
}
n += 3;

// Category database overrides must not bypass the shared Google snippet limits.
for (const [stored, generated] of [
  ['A category title that is much too long for a Google search result | Stermont Arcade', catTitle('Rodent Control', 'rodent-control')],
  ['Valid Category Title | Stermont', catTitle('Rodent Control', 'rodent-control')],
  ['', catTitle('Pest Control & Fumigation', 'pest-control-fumigation')]
]) {
  const fitted = fitCategoryTitle(stored, generated);
  assert.ok(fitted.length <= TITLE_MAX, `category title exceeds limit: ${fitted}`);
}
const generatedRodentDesc = catDescription('Rodent Control', 'rodent-control');
assert.equal(fitCategoryDescription('x'.repeat(180), generatedRodentDesc), generatedRodentDesc);
assert.equal(fitCategoryDescription('Short description.', generatedRodentDesc), generatedRodentDesc);
assert.equal(fitCategoryDescription(generatedRodentDesc, 'fallback'), generatedRodentDesc);
assert.ok(generatedRodentDesc.length >= 120 && generatedRodentDesc.length <= DESC_MAX);

for (const [c, slug] of cats) {
  const t = catTitle(c, slug), d = catDescription(c, slug); n += 2;
  assert.ok(t.length <= TITLE_MAX, `cat title ${t.length}: ${t}`);
  assert.ok(d.length >= 120 && d.length <= DESC_MAX, `cat desc ${d.length}: ${d}`);
  assert.ok(!d.includes('…'), `category description must end cleanly: ${d}`);
  assert.ok(!/(top-quality|wholesale prices|PCPB-approved)/i.test(d), `category description contains an unsupported blanket claim: ${d}`);
  const regulated = /PCPB/.test(d);
  assert.equal(regulated, ['crop-insecticides', 'bed-bug-killers', 'adjuvants-growth-regulators'].includes(slug), `PCPB claim wrong for ${slug}: ${d}`);
}
assert.equal(catTitle('Rodent Control', 'rodent-control'), 'Rat & Mouse Control Products in Kenya | Stermont');
assert.equal(catTitle('Pest Control & Fumigation', 'pest-control-fumigation'), 'Pest Control & Fumigation Products in Kenya | Stermont');
assert.equal(catTitle('Mosquito & Fly Control', 'mosquito-fly-control'), 'Mosquito & Fly Control Products in Kenya | Stermont');
assert.match(catDescription('Rodent Control', 'rodent-control'), /rat and mouse bait, traps and monitoring stations/i);
assert.match(catDescription('Pest Control & Fumigation', 'pest-control-fumigation'), /cockroaches, bed bugs, termites and rodents/i);
assert.match(catDescription('Mosquito & Fly Control', 'mosquito-fly-control'), /mosquito coils, electric mats, vapourisers, sprays and fly traps/i);
assert.equal(productType('bed-bug-killers'), 'pest'); assert.equal(productType('herbicides'), 'agro');
assert.equal(productType('fertilizers'), 'farm'); assert.equal(productType('smartphones'), 'general');
const leads = new Set(names.map(x => powerWord(x, { catSlug: 'crop-insecticides' })));
assert.ok(leads.size >= 3, `expected variety of power words, got ${[...leads]}`);

// Trust badges and H2 headings
for (const ctx of ctxs) {
  const b = pdpBadges(ctx).join(' | '); n += 3;
  assert.ok(pdpBadges(ctx).every(x => x.startsWith('✓ ')), `badge needs a tick: ${b}`);
  assert.ok(/Fast M-Pesa Checkout/.test(b) && /Sarit Centre Pickup \| Delivery to 47 Counties/.test(b), `missing M-Pesa/pickup badge: ${b}`);
  assert.ok(!/(#1|top-rated|guaranteed|certified)/i.test(b), `unverifiable badge: ${b}`);
}
assert.ok(pdpBadges({ catSlug: 'crop-insecticides' })[0].includes('PCPB Approved'));
assert.ok(!pdpBadges({ catSlug: 'fertilizers' }).join().includes('PCPB'));
assert.ok(!pdpBadges({ catSlug: 'kitchen', brand: 'Stermont Arcade' }).join().includes('Original'));
assert.equal(pdpHeadings('bed-bug-killers').features, 'Product Features & Target Dudu Control');
assert.equal(pdpHeadings('herbicides').features, 'Product Features & Crop Protection');
assert.equal(pdpHeadings('smartphones').features, 'Product Features & Key Details');
assert.equal(pdpHeadings('smartphones').guide, 'How to Choose, Use & Care for This Product');
assert.equal(pdpHeadings('smartphones').uses, 'Product Uses & Practical Buying Guide');
assert.equal(pdpHeadings('fertilizers').uses, 'Farm Uses & Application Guidance');
assert.equal(pdpHeadings('herbicides').uses, 'Crop Protection Uses & Application Guidance');
assert.equal(pdpHeadings('smartphones').price, 'Product Price, M-Pesa Checkout & Ordering in Kenya');
n += 8;

// generate-products.mjs prints pdpHeadings().delivery as an <h2>; it must never be empty (it was, on every product page, before 2026-10-29).
for (const slug of ['bed-bug-killers', 'herbicides', 'smartphones', undefined]) { assert.ok(String(pdpHeadings(slug).delivery || '').length > 10, `empty delivery heading for ${slug}`); n++; }

// Owner's catalog names (products.seo_name, from the Master Catalog SEO Mapping PDF): every lead word it uses must be recognised, so pdpH1/pdpTitle
// never stack "Original" or a power word in front of it ("Original Top-Rated ...", "Powerful Certified ...").
const catalogNames = [
  'Top-Quality 2 Litre Hand Pressure Sprayer', 'Top-Rated Absolute 375SC Systemic Fungicide', '#1 Rated Premise 200 SC Termiticide',
  'Fast-Acting Bedlam 200SL Bedbug Insecticide', 'Highly Effective Bromarat 0.005 RB Rodent Bait', 'Heavy-Duty Mchwatox 350 SC Termiticide',
  'Odourless Promax 20EC Bedbug Insecticide', 'Original Actellic 25EC Insecticide', 'Professional Tatua Advion Cockroach Gel Bait Tube',
  'Professional Grade Covver Xtra 500SC Fungicide', 'Reliable Chariot 500SC Fungicide', 'Certified Lysine Feed Amino Acid',
  'Commercial-Grade Catapult 480SL Herbicide', 'Effective Bat CRP Bat Repellent', 'Elegant OURSTART Men\'s Quartz Watch (Gold/Silver)',
  'Genuine Bayer Baraki Pellets Rat & Mice Poison', 'High-Potency Darvin 50EW Insecticide', 'High-Yield Optimizer Biostimulant (250ml)',
  'Leading Beanpro 480SL Herbicide', 'Powerful Bazooka 18EC Insecticide', 'Premium Glamstar Double Door Refrigerator',
  'Sturdy Lumagogo 210cm Adjustable Tripod Stand Set', 'Trendy Urban Comfort Women\'s Tracksuit Set', 'Trusted Popvet Total Dewormer for Dogs (4 Tabs)',
  'Ultimate TCL 75C6K QD-Mini LED 4K Smart TV', 'Value-Pack SONAR X2 Kettle with Gift Jug Set', 'Veterinary Standard Levafas Diamond Fluke & Worm Drench',
  'Weatherproof Rodilon Wax Blocks'
];
for (const nm of catalogNames) {
  assert.ok(hasLeadWord(nm), `lead word not recognised: ${nm}`); n++;
  for (const ctx of ctxs) {
    assert.equal(pdpH1(nm, ctx), buyName(nm), `H1 must be the owner's name with only the Buy prefix: ${pdpH1(nm, ctx)}`);
    assert.ok(pdpTitle(nm, ctx).startsWith(nm.slice(0, 12)) || pdpTitle(nm, ctx).length <= TITLE_MAX, `title lost the lead word: ${pdpTitle(nm, ctx)}`); n += 2;
  }
}
// names with no lead word still get one (unchanged behaviour)
for (const nm of ['Bazooka 18EC', 'Samsung Galaxy A15 128GB', 'Odour Control Spray', 'Professionals Choice Kit']) { assert.ok(!hasLeadWord(nm), `false positive: ${nm}`); n++; }
console.log('example PDP :', pdpTitle('Bazooka 18EC Insecticide (1L)', { catSlug: 'crop-insecticides' }));
console.log('example desc:', pdpDescription('Bazooka 18EC', { catSlug: 'crop-insecticides' }));
console.log('example cat :', catTitle('Crop Insecticides'));
console.log('example cdsc:', catDescription('Crop Insecticides', 'crop-insecticides'));


// ProductGroup offers must point at the selected pack-size fragment, not every size at the base variant.
assert.equal(pdpVariantUrl('/p/premise-200-sc-termiticide-50-ml.html', 'premise-200-sc-termiticide-50-ml', 'premise-200-sc-termiticide-50-ml'),
  'https://stermontarcade.co.ke/p/premise-200-sc-termiticide-50-ml.html');
assert.equal(pdpVariantUrl('/p/premise-200-sc-termiticide-50-ml.html', 'premise-200-sc-termiticide-1-litre', 'premise-200-sc-termiticide-50-ml'),
  'https://stermontarcade.co.ke/p/premise-200-sc-termiticide-50-ml.html#premise-200-sc-termiticide-1-litre');
assert.equal(pdpVariantUrl('/p/item.html', '', 'item'), 'https://stermontarcade.co.ke/p/item.html');
assert.equal(pdpVariantUrl('/p/item.html', 'size a', 'item'), 'https://stermontarcade.co.ke/p/item.html#size%20a');
assert.equal(pdpVariantUrl('/p/item.html', 'item-xl', 'item', 'https://shop.example/'), 'https://shop.example/p/item.html#item-xl');
n += 4;

// Stored catalogue titles must obey the actual 60-character PDP title limit.
const fitFallback = pdpTitle('YaraBela Extran CAN Fertilizer 50kg', { catSlug: 'fertilizers' });
assert.ok(fitFallback.length <= TITLE_MAX);
assert.ok(fitStoredTitle('YaraBela Extran CAN Fertilizer 50kg | Stermont Arcade', fitFallback).length <= TITLE_MAX);
assert.equal(fitStoredTitle('A'.repeat(72), fitFallback), fitFallback, 'an overlong stored title falls back to the safe generated title');
assert.ok(fitStoredTitle('A'.repeat(61), fitFallback).length <= TITLE_MAX, '61–75 character stored titles must not leak into <title>');
n += 4;

console.log(`OK: ${n} checks, 0 violations`);
