// Stermont Arcade — live HTTP check for every product URL in sitemap-products.xml.
// Run only as part of a deliberate full-catalogue scan. This checks today's HTTP response,
// separately from Google's last-crawl/index-status record.
import { readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const SITE = 'https://stermontarcade.co.ke';
export function extractProductUrls(xml) {
  return [...String(xml).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim())
    .filter(u => { try { const x = new URL(u); return x.origin === SITE && x.pathname.startsWith('/p/'); } catch { return false; } });
}
function attr(tag, name) {
  const m = tag.match(new RegExp("\\b" + name + "\\s*=\\s*([\"'])(.*?)\\1", 'i'));
  return m ? m[2] : '';
}
export function parsePage(html) {
  const tags = [...String(html).matchAll(/<link\b[^>]*>/gi)].map(m => m[0]);
  const canonicalTag = tags.find(t => /\brel\s*=\s*(["'])canonical\1/i.test(t));
  const title = (String(html).match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
  return { canonical: canonicalTag ? attr(canonicalTag, 'href') : '', title: title.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() };
}
export function summarize(rows) {
  const counts = {};
  for (const r of rows) counts[String(r.status ?? 'ERROR')] = (counts[String(r.status ?? 'ERROR')] || 0) + 1;
  return { total: rows.length, counts, errors: rows.filter(r => r.error), non200: rows.filter(r => r.status !== 200) };
}
async function inspect(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { redirect: 'manual', headers: { 'user-agent': 'StermontArcade-Live-URL-Health/1.0' }, signal: AbortSignal.timeout(15000) });
      const contentType = response.headers.get('content-type') || '';
      const location = response.headers.get('location') || '';
      const html = response.status === 200 && /text\/html/i.test(contentType) ? await response.text() : '';
      const page = parsePage(html);
      return { url, status: response.status, location, canonical: page.canonical, title: page.title, content_type: contentType, error: '' };
    } catch (e) {
      if (attempt === 2) return { url, status: null, location: '', canonical: '', title: '', content_type: '', error: String(e?.message || e).slice(0, 250) };
      await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
}
export async function checkUrls(urls, concurrency = 8) {
  const rows = new Array(urls.length); let next = 0;
  async function worker() {
    while (true) {
      const i = next++; if (i >= urls.length) return;
      rows[i] = await inspect(urls[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, worker));
  return rows;
}
export function formatReport(rows) {
  const s = summarize(rows);
  const lines = ['# Live product URL HTTP check', '', "This is a direct HTTP check from the GitHub Actions runner. It is separate from Google Search Console's last-crawl status.", '', 'Checked **' + s.total + '** product URLs.', '', '| HTTP result | URLs |', '|---|---:|'];
  for (const [status, count] of Object.entries(s.counts).sort((a,b) => Number(a[0]) - Number(b[0]))) lines.push('| ' + status + ' | ' + count + ' |');
  const bad = rows.filter(r => r.status !== 200 || r.error);
  if (bad.length) {
    lines.push('', '## URLs needing attention', '', '| URL | HTTP | Redirect location | Canonical | Error |', '|---|---:|---|---|---|');
    for (const r of bad) lines.push('| ' + r.url + ' | ' + (r.status ?? 'ERROR') + ' | ' + r.location + ' | ' + r.canonical + ' | ' + (r.error || '').replace(/\|/g, '\\|') + ' |');
  } else lines.push('', 'All inspected product URLs returned HTTP 200.');
  return lines.join('\n');
}
async function main() {
  if (!existsSync('sitemap-products.xml')) throw new Error('sitemap-products.xml is missing.');
  const urls = extractProductUrls(readFileSync('sitemap-products.xml', 'utf8'));
  if (!urls.length) throw new Error('No product URLs found in sitemap-products.xml.');
  const rows = await checkUrls(urls, 8);
  console.log(formatReport(rows));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
