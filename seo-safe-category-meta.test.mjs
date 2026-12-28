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
const item = SAFE_CATEGORY_META['appliances.html'];
const page = "<title>Old title</title>" +
  "<meta content='old' name='description'><meta content='old og' property='og:description'>" +
  "<meta content='old twitter' name='twitter:description'><meta content='old og title' property='og:title'>" +
  "<meta content='old twitter title' name='twitter:title'>" +
  "<link href='" + item.canonical + "' rel='canonical'><h1>Home Appliances in Kenya</h1><p>" + item.expectedIntro + "</p>";
const out = applySafeCategoryMeta(page, item);
assert.ok(out.includes('<title>' + htmlEscape(item.title) + '</title>')); n++;
assert.ok(out.includes(htmlEscape(item.description))); n++;
assert.ok(out.includes(htmlEscape(item.title))); n++;
assert.ok(out.includes('<h1>Home Appliances in Kenya</h1>')); n++;
assert.equal(applySafeCategoryMeta(page, { ...item, canonical: 'https://stermontarcade.co.ke/c/not-allowlisted.html' }), page); n++;
assert.equal(applySafeCategoryMeta(page, { ...item, title: 'Title that is too long '.repeat(4) }), page); n++;
assert.equal(applySafeCategoryMeta(page, { ...item, description: 'too short' }), page); n++;

const kitchen = SAFE_CATEGORY_META['kitchen-dining.html'];
const kitchenPage = page.replace(item.canonical, kitchen.canonical).replace('<h1>Home Appliances in Kenya</h1>', '<h1>' + kitchen.expectedH1 + '</h1>').replace('<p>' + item.expectedIntro + '</p>', '<p>' + kitchen.expectedIntro + '</p>');
const kitchenOut = applySafeCategoryMeta(kitchenPage, kitchen);
assert.ok(kitchenOut.includes('<h1>' + htmlEscape(kitchen.h1) + '</h1>')); n++;
assert.ok(kitchenOut.includes('<p>' + htmlEscape(kitchen.intro) + '</p>')); n++;
assert.equal(applySafeCategoryMeta(kitchenPage, { ...kitchen, expectedH1: 'different existing H1' }), kitchenPage); n++;

const introEntries = Object.entries(SAFE_CATEGORY_META).filter(([, entry]) => entry.expectedIntro);
assert.equal(introEntries.length, 8); n++;
for (const [fileName, entry] of introEntries) {
  assert.ok(entry.intro && entry.intro.length > 50, fileName + ' must have a complete safe-category introduction'); n++;
  assert.doesNotMatch(entry.intro, /formulation|consumables|If a listing\.$/i, fileName + ' must not use generic or truncated category copy'); n++;
  const expectedParagraph = '<p>' + entry.expectedIntro + '</p>';
  const fixture = '<title>Old title</title>' +
    '<meta name="description" content="old"><meta property="og:description" content="old"><meta name="twitter:description" content="old">' +
    '<link rel="canonical" href="' + entry.canonical + '">' +
    '<h1>' + (entry.expectedH1 || 'Category in Kenya') + '</h1>' + expectedParagraph;
  const out = applySafeCategoryMeta(fixture, entry);
  assert.ok(out.includes('<p>' + htmlEscape(entry.intro) + '</p>'), fileName + ' should replace its exact approved intro'); n++;
  const changed = fixture.replace(expectedParagraph, '<p>Different content</p>');
  assert.equal(applySafeCategoryMeta(changed, entry), changed, fileName + ' must fail closed on changed source text'); n++;
  const duplicated = fixture.replace(expectedParagraph, expectedParagraph + expectedParagraph);
  assert.equal(applySafeCategoryMeta(duplicated, entry), duplicated, fileName + ' must fail closed on duplicate source text'); n++;
}

const dir = mkdtempSync(join(tmpdir(), 'stm-safe-category-meta-'));
const cdir = join(dir, 'c'); mkdirSync(cdir);
writeFileSync(join(cdir, 'appliances.html'), page);
writeFileSync(join(cdir, 'kitchen-dining.html'), kitchenPage);
const unlisted = page.replace(item.canonical, 'https://stermontarcade.co.ke/c/unlisted-category.html');
writeFileSync(join(cdir, 'unlisted-category.html'), unlisted);
runSafeCategoryMeta({ dir: cdir });
const saved = readFileSync(join(cdir, 'appliances.html'), 'utf8');
const savedKitchen = readFileSync(join(cdir, 'kitchen-dining.html'), 'utf8');
assert.ok(saved.includes('<title>' + htmlEscape(item.title) + '</title>')); n++;
assert.ok(savedKitchen.includes('<h1>' + htmlEscape(kitchen.h1) + '</h1>')); n++;
assert.equal(readFileSync(join(cdir, 'unlisted-category.html'), 'utf8'), unlisted); n++;
assert.equal(Object.keys(SAFE_CATEGORY_META).length, 11); n++;
console.log('OK: ' + n + ' safe-category metadata checks, 0 violations');
