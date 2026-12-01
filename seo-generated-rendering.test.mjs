// CI guard for the visible body of generated p/*.html product pages.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
const files = readdirSync('p').filter(f => f.endsWith('.html'));
assert.ok(files.length > 0, 'generated p/*.html pages must exist');
let checked = 0;
for (const file of files) {
  const html = readFileSync('p/' + file, 'utf8');
  if (!html.includes('<meta name="stm-id"')) continue; // ignore historical redirect stubs
  const body = (html.match(/<div class="[^"]*\bbox\b[^"]*\bproduct-description\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i) || [])[1] || '';
  assert.ok(body, file + ': visible product-description body must exist');
  assert.ok(!/&lt;\/?(?:h2|h3|h4|p|strong)\b/i.test(body), file + ': escaped HTML tag leaked into visible description');
  assert.ok(!/\[[^\]]+\]\((?:https?:\/\/|\/)[^)]+\)/.test(body), file + ': unrendered Markdown link leaked into visible description');
  checked++;
}
console.log('seo-generated-rendering: ' + checked + ' generated product pages passed escaped-HTML and Markdown-link checks.');
