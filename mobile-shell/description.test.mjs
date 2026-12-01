// Run: node mobile-shell/description.test.mjs  (tests the pure description helpers inside mobile-shell/app.js)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
const block = src.slice(src.indexOf('/* @desc-start'), src.indexOf('/* @desc-end */'));
assert.ok(block.includes('function splitProductDescription'), 'markers found');
const { splitProductDescription, splitFaq, parseSpecs, splitSteps } = new Function(block + '\nreturn { splitProductDescription, splitFaq, parseSpecs, splitSteps };')();
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const titles = s => s.map(x => x.title);

const advion = 'Tatua Advion Cockroach Gel Bait (30 g, 4 x 30 g) Tatua Advion is a ready-to-use cockroach gel bait supplied in a 30 g applicator tube. Because only small dots are used, it is neat and precise. KEY FEATURES • Ready-to-use cockroach gel bait • 30 g applicator tube • No mixing needed SPECIFICATIONS • Brand: Tatua • Form: Ready-to-use gel in an applicator tube WHERE IT HELPS Cockroaches hide in tight places. HOW TO USE IT Clean the area first. Apply small dots. BEFORE YOU START • Wipe the cupboards • Fix leaks SAFETY Read the label before use. Wash your hands after use. STORAGE Keep in a cool, dry place. FREQUENTLY ASKED QUESTIONS Why a gel? Cockroaches eat it. It is neat. How much gel should I apply? Use small dots. ORDER Order Tatua Advion Cockroach Gel Bait online, pay by M-Pesa and get delivery to all 47 counties. Questions? WhatsApp +254 789 514 060. PRODUCT BUYING GUIDE: Tatua Advion is listed in the range. WHO MAY NEED THIS PRODUCT: filler. PLANNING FOR USE: filler.'.replace(/ (KEY FEATURES|SPECIFICATIONS|WHERE IT HELPS|HOW TO USE IT|BEFORE YOU START|SAFETY|STORAGE|FREQUENTLY ASKED QUESTIONS|ORDER) /g, '\n$1\n');
const s = splitProductDescription(advion);
assert.deepEqual(titles(s), ['Product overview', 'Key features & benefits', 'Specifications & details', 'Uses & applications', 'How to use', 'Before you start', 'Safety information', 'Storage & handling', 'Frequently asked questions', 'Ordering, payment & delivery']); n++;
const all = s.map(x => x.body).join(' ');
ok(all.includes('ready-to-use cockroach gel bait supplied'), 'ready-to-use not cut');
ok(all.includes('small dots are used, it is neat'), '"used" not cut');
ok(all.includes('Read the label before use. Wash'), '"before use" not cut');
ok(all.includes('pay by M-Pesa and get delivery to all 47 counties'), '"get delivery" not cut');
ok(!/BUYING GUIDE|filler/.test(all), 'buying guide boilerplate removed');
ok(!s.some(x => x.title === 'More product information'), 'no generic repeated heading');
ok(s.find(x => x.title === 'Safety information').body.startsWith('Read the label'), 'safety text under Safety');
const responsible = splitProductDescription('Product overview text.\\nSAFETY AND RESPONSIBLE HANDLING\\nRead the complete label. Wear the required protective equipment.\\nSTORAGE AND DISPOSAL\\nKeep in the original container.');
ok(titles(responsible).includes('Safety information'), 'full responsible-handling heading is recognized');
ok(!responsible.find(x => x.title === 'Safety information').body.startsWith('AND RESPONSIBLE'), 'responsible-handling words are not left in safety body');
ok(responsible.find(x => x.title === 'Safety information').body.startsWith('Read the complete label'), 'safety body begins with actual safety guidance');
ok(responsible.find(x => x.title === 'Storage & handling').body.startsWith('Keep in the original container'), 'storage and disposal words are consumed as one heading');

assert.deepEqual(titles(splitProductDescription('One paragraph of plain text with no labels. It is used daily and it is safe to order. '.repeat(12))), ['Product overview']); n++;
ok(splitProductDescription('').length === 0, 'empty');
assert.deepEqual(titles(splitProductDescription('Intro.\\nSAFETY\\nWear gloves.\\nSTORAGE\\nKeep dry.\\nSAFETY\\nWash hands.')), ['Product overview', 'Safety information', 'Storage & handling']); n++;
ok(splitFaq('Why a gel? Cockroaches eat it. It is neat. How much? Use small dots.').length === 2, 'faq pairs');
ok(splitFaq('Only one sentence.') === null, 'non faq text');
// spec table: only when every bullet is "Label: value"
assert.deepEqual(parseSpecs(['Brand: Tatua', 'Form: Ready-to-use gel: tube']), [['Brand', 'Tatua'], ['Form', 'Ready-to-use gel: tube']]); n++;
ok(parseSpecs(['Brand: Tatua', 'No label here']) === null && parseSpecs(['Brand: Tatua']) === null, 'mixed or single rows stay a list');
// numbered steps need at least two sentences
ok(splitSteps('Clean first. Apply dots. Check later.').length === 3 && splitSteps('One sentence only.') === null, 'steps');
console.log(`mobile-shell description: ${n} checks passed`);


// Version 8: raw and escaped HTML normalises in the mobile shell; decimal values remain intact and placeholder sentences disappear.
const mobileClean = splitProductDescription('<h2>Product overview</h2><p>Romectin 1.8 EC is supplied in a 250ml pack. The active ingredient is not confirmed for this listing. The separate 2.5kg pack is also listed.</p>');
assert.deepEqual(titles(mobileClean), ['Product overview']); n++;
const mobileBody = mobileClean.map(x => x.body).join(' ');
ok(mobileBody.includes('Romectin 1.8 EC') && mobileBody.includes('2.5kg pack'), 'mobile-shell preserves decimal formulation and pack size');
ok(!/not confirmed/i.test(mobileBody), 'mobile-shell omits sentences containing not confirmed');
const mobileEscaped = splitProductDescription('&lt;h2&gt;Product overview&lt;/h2&gt;&lt;p&gt;&lt;strong&gt;Topcop 50 WP&lt;/strong&gt; is supplied in a 2.5kg pack.&lt;/p&gt;');
ok(mobileEscaped.map(x => x.body).join(' ').includes('Topcop 50 WP'), 'mobile-shell converts escaped HTML tags and retains text');
ok(!mobileEscaped.map(x => x.body).join(' ').includes('&lt;h2&gt;'), 'mobile-shell never exposes escaped heading tags');


const mobileInlineLabels = splitProductDescription('This product has KEY FEATURES and SPECIFICATIONS listed in the copy. SAFETY and BUYING GUIDE are words in the sentence, not standalone headings.');
assert.deepEqual(titles(mobileInlineLabels), ['Product overview']); n++;
