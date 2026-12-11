import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const backslash = String.fromCharCode(92), plus = String.fromCharCode(43);
const retiredPhone = new RegExp(backslash + plus + '?254' + backslash + 's*748' + backslash + 's*888' + backslash + 's*230', 'g');

export function replaceCustomerCareNumber(source) {
  return source.replace(retiredPhone, (match, offset, full) => {
    const before = full.slice(Math.max(0, offset - 12), offset).toLowerCase();
    if (before.endsWith('tel:')) return '+254789514060';
    if (before.endsWith('wa.me/')) return '254789514060';
    return match.startsWith('+') ? '+254 789 514 060' : '254789514060';
  });
}

const rootFiles = [
  'index.html', 'contact.html', 'shipping.html', 'checkout.html',
  'storefront-neon.html', 'services/index.html', 'PUBLISHING_RULES.md',
  'SEO-PLAYBOOK.md', 'HANDOFF-phone-number.md', 'HANDOFF-live.md', 'llms.txt'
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

export function normalizeCustomerCareFiles() {
  const rootHtmlFiles = readdirSync('.', { withFileTypes: true }).filter(entry => entry.isFile() && /\\.html$/i.test(entry.name)).map(entry => entry.name);
const files = [...new Set([...rootFiles.filter(existsSync), ...rootHtmlFiles, ...generatedDirs.flatMap(walk)])];
  const changed = [];
  for (const path of files) {
    const before = readFileSync(path, 'utf8');
    const after = replaceCustomerCareNumber(before);
    if (after !== before) {
      writeFileSync(path, after);
      changed.push(path);
    }
  }
  return changed;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const changed = normalizeCustomerCareFiles();
  console.log('Customer-care number cleanup: ' + changed.length + ' file(s) updated.');
  for (const path of changed) console.log('Updated ' + path);
  console.log('M-Pesa payment/till numbers are not matched or modified.');
}
