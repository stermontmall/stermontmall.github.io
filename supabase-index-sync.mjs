// Supabase fallback for Google's URL-inspection queue and report history.
// Used only when Neon is over quota/unavailable; catalogue data remains under the existing failover.
import { readFileSync, existsSync, writeFileSync } from 'node:fs';

const SITE = 'https://stermontarcade.co.ke';
const base = (process.env.SUPABASE_URL || 'https://wuuufrmsngawrmgxzlfm.supabase.co').replace(/\/$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const mode = process.argv[2] || 'totals';
if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is required for the indexing fallback.');

async function request(table, params = {}, options = {}) {
  const url = new URL(base + '/rest/v1/' + table);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const headers = {
    apikey: key,
    authorization: 'Bearer ' + key,
    accept: 'application/json',
    ...(options.body ? { 'content-type': 'application/json' } : {}),
    ...(options.headers || {})
  };
  const response = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(30000)
  });
  if (!response.ok) throw new Error('Supabase ' + options.method + ' ' + table + ' failed (HTTP ' + response.status + '): ' + (await response.text()).slice(0, 500));
  if (response.status === 204) return [];
  const text = await response.text();
  return text ? JSON.parse(text) : [];
}
async function allRows(table, select) {
  const out = [];
  for (let start = 0; ; start += 1000) {
    const page = await request(table, { select, limit: '1000', offset: String(start) });
    out.push(...page);
    if (page.length < 1000) return out;
  }
}
async function upsert(table, rows, conflict) {
  for (let i = 0; i < rows.length; i += 100) {
    await request(table, { on_conflict: conflict }, {
      method: 'POST', body: rows.slice(i, i + 100),
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }
    });
  }
}
async function removeStaleQueueRows(currentUrls) {
  const current = new Set(currentUrls);
  const existing = await allRows('google_product_sitemap_urls', 'url');
  const stale = existing.map(r => r.url).filter(url => !current.has(url));
  for (let i = 0; i < stale.length; i += 50) {
    const batch = stale.slice(i, i + 50);
    const filter = 'in.(' + batch.map(url => '"' + url.replace(/"/g, '\\"') + '"').join(',') + ')';
    await request('google_product_sitemap_urls', { url: filter }, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  }
}
function sitemapEntries(file) {
  if (!existsSync(file)) return [];
  return [...readFileSync(file, 'utf8').matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*(?:<lastmod>([^<]+)<\/lastmod>)?\s*<\/url>/g)]
    .map(m => ({ url: m[1], lastmod: m[2] || null }));
}
function parseTable(report, heading) {
  const section = report.split(heading)[1]?.split(/^## /m)[0] || '';
  const rows = [];
  for (const line of section.split('\n')) {
    const m = line.match(/^\|\s*(\/[^|]+)\s*\|\s*([^|]+)\s*\|\s*([^|]+)\s*\|\s*([^|]*)\s*\|$/);
    if (!m || /^\s*-+\s*$/.test(m[1])) continue;
    const path = m[1].trim();
    if (!path.startsWith('/')) continue;
    rows.push({
      url: new URL(path, SITE).toString(),
      state: m[2].trim(),
      crawled: m[3].trim(),
      canonical: m[4].trim() ? new URL(m[4].trim(), SITE).toString() : null
    });
  }
  return rows;
}
async function productTotals() {
  const urls = (await allRows('google_product_sitemap_urls', 'url')).map(r => r.url);
  if (!urls.length) throw new Error('Supabase product sitemap priority table is empty; refusing to report misleading totals.');
  const urlSet = new Set(urls);
  const inspected = (await allRows('google_index_inspections', 'url,verdict,coverage_state,inspected_at'))
    .filter(r => urlSet.has(r.url));
  const latest = new Map();
  for (const r of inspected) {
    const previous = latest.get(r.url);
    if (!previous || Date.parse(r.inspected_at) > Date.parse(previous.inspected_at)) latest.set(r.url, r);
  }
  const indexed = [...latest.values()].filter(r => r.verdict === 'PASS').length;
  const notIndexed = [...latest.values()].filter(r => r.verdict === 'FAIL').length;
  const total = urls.length;
  const pending = Math.max(0, total - indexed - notIndexed);
  const pct = total ? Math.round(1000 * indexed / total) / 10 : 0;
  const reasons = {};
  for (const r of latest.values()) if (r.verdict === 'FAIL') reasons[r.coverage_state] = (reasons[r.coverage_state] || 0) + 1;
  return { total, indexed, notIndexed, pending, pct, reasons };
}

if (mode === 'queue') {
  const entries = [...new Map(sitemapEntries('sitemap-products.xml').filter(e => e.url.includes('/p/')).map(e => [e.url, e])).values()];
  if (!entries.length) throw new Error('sitemap-products.xml has no product URLs; refusing to clear the existing priority queue.');
  const rows = entries.map(e => ({
    url: e.url,
    slug: decodeURIComponent(new URL(e.url).pathname.split('/').pop().replace(/\.html$/, '')),
    lastmod: e.lastmod
  }));
  await upsert('google_product_sitemap_urls', rows, 'url');
  await removeStaleQueueRows(rows.map(r => r.url));
  console.log('Supabase Google inspection priority queue refreshed: ' + rows.length + ' current product URLs.');
} else if (mode === 'index') {
  const report = existsSync('index-status.md') ? readFileSync('index-status.md', 'utf8') : '';
  if (!report) throw new Error('index-status.md is missing; refusing to store an empty report.');
  const quotaOnly = /quota is used up right now/i.test(report);
  let checked = 0, indexed = 0, notIndexed = 0, indexedRows = [], failedRows = [];
  if (!quotaOnly) {
    const summary = report.match(/Checked\s+\*\*(\d+)\*\*\s+pages with Google[\s\S]*?\*\*(\d+) indexed\*\*,\s+\*\*(\d+) not indexed\*\*/i);
    if (!summary) throw new Error('Could not parse Google indexing summary; refusing to store zero counts.');
    checked = Number(summary[1]); indexed = Number(summary[2]); notIndexed = Number(summary[3]);
    if (indexed + notIndexed > checked) throw new Error('Google indexing totals exceed checked page count.');
    indexedRows = parseTable(report, '## All pages indexed');
    failedRows = parseTable(report, '## All pages not indexed');
    if (indexed > 0 && indexedRows.length === 0) throw new Error('Indexed summary has no per-URL rows.');
    if (notIndexed > 0 && failedRows.length === 0) throw new Error('Not-indexed summary has no per-URL rows.');
    const now = new Date().toISOString();
    const records = [
      ...indexedRows.map(r => ({ ...r, verdict: 'PASS' })),
      ...failedRows.map(r => ({ ...r, verdict: 'FAIL' }))
    ].map(r => ({
      url: r.url,
      verdict: r.verdict,
      coverage_state: r.state,
      last_crawl: r.crawled && !['never', 'unknown'].includes(r.crawled) ? r.crawled + 'T00:00:00Z' : null,
      google_canonical: r.canonical,
      inspected_at: now,
      raw: { source: 'search-console-url-inspection', checked_at: now }
    }));
    await upsert('google_index_inspections', records, 'url');
  }
  const totals = await productTotals();
  await request('seo_audits', {}, {
    method: 'POST',
    body: [{
      source: 'google-search-console-url-inspection-supabase-fallback',
      issue_count: notIndexed,
      report_markdown: report,
      metrics: {
        checked_pages: checked, indexed_pages: indexed, not_indexed_pages: notIndexed,
        indexed_url_records: indexedRows.length, not_indexed_url_records: failedRows.length,
        quota_exhausted: quotaOnly, products_total: totals.total,
        products_indexed: totals.indexed, products_not_indexed: totals.notIndexed,
        products_awaiting_check: totals.pending, products_indexed_pct: totals.pct
      }
    }],
    headers: { Prefer: 'return=minimal' }
  });
  console.log('Supabase fallback saved Google indexing report; cumulative product indexing: ' + totals.indexed + '/' + totals.total + ' (' + totals.pct + '%).');
} else if (mode === 'totals') {
  const t = await productTotals();
  const reasons = Object.entries(t.reasons).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const md = [
    '## Products indexed by Google: **' + t.indexed + ' of ' + t.total + '** (' + t.pct + '%)',
    '', '| | Products |', '|---|---|',
    '| Indexed | ' + t.indexed + ' |',
    '| Checked, not indexed | ' + t.notIndexed + ' |',
    '| Not checked yet | ' + t.pending + ' |', ''
  ];
  if (reasons.length) md.push('Top reasons products are not indexed:', ...reasons.map(([s, n]) => '- ' + s + ': ' + n), '');
  md.push('_Cumulative across current product sitemap URLs, read from Supabase indexing records. Updated ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC._', '');
  writeFileSync('index-totals.md', md.join('\n'));
  writeFileSync('index-headline.txt', t.indexed + ' of ' + t.total + ' products indexed');
  console.log(md.join('\n'));
} else {
  throw new Error('Unknown mode: ' + mode);
}
