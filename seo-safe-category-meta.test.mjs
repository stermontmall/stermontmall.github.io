// Run: node seo-safe-category-meta.test.mjs (no dependencies)
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SAFE_CATEGORY_META, applySafeCategoryMeta, runSafeCategoryMeta } from './seo-safe-category-meta.mjs';

const htmlEscape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let n = 0;
for (const [file, item] of Object.entries(SAFE_CATEGORY_META)) {
  assert.ok(file.endsWith('.html'));
  assert.equal(item.canonical, 'https://stermontarcade.co.ke/c/' + file);
  assert.ok(item.title.length <= 60);
  assert.ok(item.description.length >= 70 && item.description.length <= 155);
  assert.match(item.description, /Kenya/i);
  assert.doesNotMatch(item.title + item.description, /top-quality|top\s+\w+|guaranteed|certified/i);
  n += 6;
}
const phones = SAFE_CATEGORY_META['phones-tablets.html'];
assert.ok(phones.expectedIntro.includes('formulation') && phones.expectedIntro.endsWith('confirmed for.'));
assert.doesNotMatch(phones.intro, /formulation|consumables|equipment|confirmed for\.$/i);
assert.ok(phones.intro.includes('memory') && phones.intro.includes('storage'));
n += 3;
const item = SAFE_CATEGORY_META['appliances.html'];
const page = "<title>Old title</title>" +
  "<meta content='old' name='description'><meta content='old og' property='og:description'>" +
  "<meta content='old twitter' name='twitter:description'><meta content='old og title' property='og:title'>" +
  "<meta content='old twitter title' name='twitter:title'>" +
  "<link href='" + item.canonical + "' rel='canonical'><h1>Home Appliances in Kenya</h1>";
const out = applySafeCategoryMeta(page, item);
assert.ok(out.includes('<title>' + htmlEscape(item.title) + '</title>')); n++;
assert.ok(out.includes(htmlEscape(item.description))); n++;
assert.ok(out.includes(htmlEscape(item.title))); n++;
assert.ok(out.includes('<h1>Home Appliances in Kenya</h1>')); n++;
assert.equal(applySafeCategoryMeta(page, { ...item, canonical: 'https://stermontarcade.co.ke/c/not-allowlisted.html' }), page); n++;
assert.equal(applySafeCategoryMeta(page, { ...item, title: 'Title that is too long '.repeat(4) }), page); n++;
assert.equal(applySafeCategoryMeta(page, { ...item, description: 'too short' }), page); n++;

const kitchen = SAFE_CATEGORY_META['kitchen-dining.html'];
const kitchenPage = page.replace(item.canonical, kitchen.canonical).replace('<h1>Home Appliances in Kenya</h1>', '<h1>' + kitchen.expectedH1 + '</h1>');
const kitchenOut = applySafeCategoryMeta(kitchenPage, kitchen);
assert.ok(kitchenOut.includes('<h1>' + htmlEscape(kitchen.h1) + '</h1>')); n++;
assert.equal(applySafeCategoryMeta(kitchenPage, { ...kitchen, expectedH1: 'different existing H1' }), kitchenPage); n++;

const phonePage = page.replace(item.canonical, phones.canonical)
  .replace('<h1>Home Appliances in Kenya</h1>', '<h1>Phones &amp; Tablets in Kenya</h1>')
  .replace('</h1>', '</h1><p>' + phones.expectedIntro + '</p>');
const phoneOut = applySafeCategoryMeta(phonePage, phones);
assert.ok(phoneOut.includes('<p>' + htmlEscape(phones.intro) + '</p>')); n++;
assert.ok(!phoneOut.includes('formulation') && !phoneOut.includes('consumables')); n++;
const changedPhonePage = phonePage.replace(phones.expectedIntro, 'different copy');
assert.equal(applySafeCategoryMeta(changedPhonePage, phones), changedPhonePage); n++;

const televisions = SAFE_CATEGORY_META['televisions.html'];
assert.ok(televisions.expectedIntro.endsWith('If a listing.'));
assert.doesNotMatch(televisions.intro, /formulation|consumables|If a listing\.$/i);
const televisionPage = page.replace(item.canonical, televisions.canonical)
  .replace('<h1>Home Appliances in Kenya</h1>', '<h1>Smart TVs in Kenya</h1>')
  .replace('</h1>', '</h1><p>' + televisions.expectedIntro + '</p>');
const televisionOut = applySafeCategoryMeta(televisionPage, televisions);
assert.ok(televisionOut.includes('<p>' + htmlEscape(televisions.intro) + '</p>')); n++;
assert.ok(!televisionOut.includes('formulation') && !televisionOut.includes('consumables')); n += 2;

const dir = mkdtempSync(join(tmpdir(), 'stm-safe-category-meta-'));
const cdir = join(dir, 'c'); mkdirSync(cdir);
writeFileSync(join(cdir, 'appliances.html'), page);
writeFileSync(join(cdir, 'kitchen-dining.html'), kitchenPage);
writeFileSync(join(cdir, 'phones-tablets.html'), phonePage);
writeFileSync(join(cdir, 'televisions.html'), televisionPage);
const unlisted = page.replace(item.canonical, 'https://stermontarcade.co.ke/c/unlisted-category.html');
writeFileSync(join(cdir, 'unlisted-category.html'), unlisted);
runSafeCategoryMeta({ dir: cdir });
const saved = readFileSync(join(cdir, 'appliances.html'), 'utf8');
const savedKitchen = readFileSync(join(cdir, 'kitchen-dining.html'), 'utf8');
const savedPhones = readFileSync(join(cdir, 'phones-tablets.html'), 'utf8');
const savedTelevisions = readFileSync(join(cdir, 'televisions.html'), 'utf8');
assert.ok(saved.includes('<title>' + htmlEscape(item.title) + '</title>')); n++;
assert.ok(savedKitchen.includes('<h1>' + htmlEscape(kitchen.h1) + '</h1>')); n++;
assert.ok(savedPhones.includes('<p>' + htmlEscape(phones.intro) + '</p>')); n++;
assert.ok(savedTelevisions.includes('<p>' + htmlEscape(televisions.intro) + '</p>')); n++;
assert.equal(readFileSync(join(cdir, 'unlisted-category.html'), 'utf8'), unlisted); n++;
assert.equal(Object.keys(SAFE_CATEGORY_META).length, 9); n++;
console.log('OK: ' + n + ' safe-category metadata checks, 0 violations');
