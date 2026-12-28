// Run: node seo-safe-meta.test.mjs (no dependencies)
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SAFE_META, SAFE_VISIBLE_COPY, applySafeMeta, applySafeVisibleCopy, runSafeMeta } from './seo-safe-meta.mjs';

let n = 0;
for (const [file, item] of Object.entries(SAFE_META)) {
  assert.ok(file.endsWith('.html'));
  assert.ok(item.id && item.canonical === 'https://stermontarcade.co.ke/p/' + file);
  assert.ok(item.description.length >= 70 && item.description.length <= 155);
  assert.match(item.description, /Kenya/i);
  assert.match(item.description, /M-Pesa/i);
  assert.doesNotMatch(item.description, /#1|top-rated|guaranteed|certified|best price/i);
  n += 6;
}
const netting2m = 'uv-stabilized-garden-bird-squirrel-protection-netting-2m-x-5m.html';
const netting4m = 'uv-stabilized-garden-bird-squirrel-protection-netting-4m-x-10m.html';
assert.match(SAFE_META[netting2m].description, /2m x 5m/); n++;
assert.match(SAFE_META[netting4m].description, /4m x 10m/); n++;
assert.notEqual(SAFE_META[netting2m].description, SAFE_META[netting4m].description); n++;
for (const file of ['hisense-55a6qken-4k-uhd-smart-tv-with-tv-guard-and-wall-mount-55-inch.html', 'hisense-ref205dr-double-door-fridge-with-water-dispenser-205-litres.html', 'samsung-galaxy-a06-4gb-ram-64gb.html']) {
  assert.ok(SAFE_META[file].description.length >= 145 && SAFE_META[file].description.length <= 155, 'safe product meta description must meet the configured 145–155 character range: ' + file);
  n++;
}
for (const [file, item] of Object.entries(SAFE_VISIBLE_COPY)) {
  assert.ok(SAFE_META[file], 'visible-copy page must also be in the metadata allowlist: ' + file);
  assert.equal(item.id, SAFE_META[file].id);
  assert.equal(item.canonical, SAFE_META[file].canonical);
  assert.ok(item.expectedH1 && item.h1.startsWith('Buy '));
  assert.ok(item.expectedLocationH2 && item.locationH2 === 'Product details and ordering information');
  assert.doesNotMatch(item.h1, /original|genuine|premium|reliable|top-quality|guaranteed|certified|#1/i);
  assert.doesNotMatch(item.locationH2, /Nairobi|Kiambu|Nakuru|Kisumu|Eldoret|Mombasa/i);
  n += 7;
}

const antaFiles = Object.keys(SAFE_META).filter(file => file.startsWith('anta-speed-racer-kids-sneakers-black-grey-eu-'));
assert.equal(antaFiles.length, 8); n++;
assert.equal(new Set(antaFiles.map(file => SAFE_META[file].title)).size, 8); n++;
for (const file of antaFiles) {
  const item = SAFE_META[file];
  const visible = SAFE_VISIBLE_COPY[file];
  assert.ok(item.expectedTitle && item.title && item.description.includes(file.match(/eu-(\\d+)\\.html$/)[1])); n++;
  const fixture = '<meta name="stm-id" content="' + item.id + '">' +
    '<link rel="canonical" href="' + item.canonical + '">' +
    '<title>' + item.expectedTitle + '</title>' +
    '<meta name="description" content="old"><meta property="og:description" content="old og"><meta name="twitter:description" content="old twitter">' +
    '<h1>' + visible.expectedH1 + '</h1><h2>' + visible.expectedLocationH2 + '</h2>';
  const metaOut = applySafeMeta(fixture, item);
  assert.ok(metaOut.includes('<title>' + item.title + '</title>')); n++;
  assert.ok(metaOut.includes('<meta name="description" content="' + item.description + '">')); n++;
  assert.equal(applySafeMeta(fixture, { ...item, expectedTitle: 'different title' }), fixture); n++;
  const visibleOut = applySafeVisibleCopy(metaOut, visible);
  assert.ok(visibleOut.includes('<h1>' + visible.h1 + '</h1>')); n++;
  assert.ok(visibleOut.includes('<h2>' + visible.locationH2 + '</h2>')); n++;
}

const file = 'samsung-galaxy-a06-4gb-ram-64gb.html';
const item = SAFE_META[file];
const visible = SAFE_VISIBLE_COPY[file];
const fixture = '<meta name="stm-id" content="' + item.id + '">' +
  '<link rel="canonical" href="' + item.canonical + '">' +
  '<title>Keep title</title><meta name="description" content="old">' +
  '<meta property="og:description" content="old og"><meta name="twitter:description" content="old twitter">' +
  '<h1>' + visible.expectedH1 + '</h1><h2>' + visible.expectedLocationH2 + '</h2>';
const metaOut = applySafeMeta(fixture, item);
assert.ok(metaOut.includes('<meta name="description" content="' + item.description + '">')); n++;
assert.ok(metaOut.includes('<meta property="og:description" content="' + item.description + '">')); n++;
assert.ok(metaOut.includes('<meta name="twitter:description" content="' + item.description + '">')); n++;
assert.ok(metaOut.includes('<title>Keep title</title>')); n++;
assert.ok(metaOut.includes('href="' + item.canonical + '"')); n++;
assert.ok(metaOut.includes('content="' + item.id + '"')); n++;
const visibleOut = applySafeVisibleCopy(metaOut, visible);
assert.ok(visibleOut.includes('<h1>' + visible.h1 + '</h1>')); n++;
assert.ok(visibleOut.includes('<h2>' + visible.locationH2 + '</h2>')); n++;
assert.ok(!/Original|Premium|Reliable|Top-Quality/.test(visibleOut)); n++;
assert.equal(applySafeMeta(fixture, { ...item, id: 'wrong-id' }), fixture); n++;
assert.equal(applySafeMeta(fixture, { ...item, canonical: 'https://stermontarcade.co.ke/p/wrong.html' }), fixture); n++;
assert.equal(applySafeVisibleCopy(fixture, { ...visible, id: 'wrong-id' }), fixture); n++;
assert.equal(applySafeVisibleCopy(fixture, { ...visible, canonical: 'https://stermontarcade.co.ke/p/wrong.html' }), fixture); n++;
assert.equal(applySafeVisibleCopy(fixture, { ...visible, expectedH1: 'not the current H1' }), fixture); n++;
assert.equal(applySafeVisibleCopy(fixture, { ...visible, expectedLocationH2: 'not the current H2' }), fixture); n++;

const dir = mkdtempSync(join(tmpdir(), 'stm-safe-meta-'));
const pdir = join(dir, 'p'); mkdirSync(pdir);
writeFileSync(join(pdir, file), fixture);
runSafeMeta({ dir: pdir });
const saved = readFileSync(join(pdir, file), 'utf8');
assert.ok(saved.includes('<meta name="description" content="' + item.description + '">')); n++;
assert.ok(saved.includes('<h1>' + visible.h1 + '</h1>')); n++;
assert.ok(saved.includes('<h2>' + visible.locationH2 + '</h2>')); n++;
assert.ok(saved.includes('<title>Keep title</title>')); n++;
console.log('OK: ' + n + ' safe-product metadata and visible-copy checks, 0 violations');
