import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const backslash = String.fromCharCode(92), plus = String.fromCharCode(43);
const retiredPhone = new RegExp('(?:' + backslash + plus + '254' + backslash + 's*' + ['748', '888', '230'].join(backslash + 's*') + '|' + ['254', '748', '888', '230'].join('') + ')', 'i');
const retiredSpacedSample = plus + '254 ' + ['748', '888', '230'].join(' ');
const retiredCompactSample = ['254', '748', '888', '230'].join('');
const paybillSample = '0' + ['748', '888', '230'].join('');
assert.match(retiredSpacedSample, retiredPhone);
assert.match(retiredCompactSample, retiredPhone);
assert.doesNotMatch(paybillSample, retiredPhone, 'M-Pesa Paybill account is not a customer-care phone number');
const rootFiles = [
  'index.html', 'contact.html', 'shipping.html', 'checkout.html',
  'storefront-neon.html', 'services/index.html', 'PUBLISHING_RULES.md',
  'SEO-PLAYBOOK.md', 'HANDOFF-phone-number.md', 'HANDOFF-live.md'
];
const generatedDirs = ['p', 'c', 'guides', 'blog', 'services', 'pest-control'];
function walk(dir) {
  if (!existsSync(dir)) return [];
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(path));
    else if (/\.html$/i.test(entry.name)) files.push(path);
  }
  return files;
}
const rootHtmlFiles = readdirSync('.', { withFileTypes: true }).filter(entry => entry.isFile() && /\\.html$/i.test(entry.name)).map(entry => entry.name);
const files = [...new Set([...rootFiles.filter(existsSync), ...rootHtmlFiles, ...generatedDirs.flatMap(walk)])];
const matches = files.filter(path => retiredPhone.test(readFileSync(path, 'utf8')));
assert.deepEqual(matches, [], 'Generated/customer-facing files must not contain the retired customer-care number. The M-Pesa account is not matched by this guard.');
console.log('OK: ' + files.length + ' generated and customer-facing files contain no retired customer-care number; M-Pesa account details remain untouched.');
