// Stermont Arcade - read-only daily low-stock and sold-out report from the live Neon Data API.
// Uses the same anonymous Neon Auth + Data API path as the storefront and product publisher.
import { appendFileSync } from 'node:fs';

const DEFAULT_LOW = 5;
const PAGE_SIZE = 200;
const AUTH = 'https://ep-dry-butterfly-bhytt90y.neonauth.c-10.eu-central-1.aws.neon.tech/stermont/auth';
const REST = 'https://ep-dry-butterfly-bhytt90y.apirest.c-10.eu-central-1.aws.neon.tech/stermont/rest/v1/';

async function getJson(url, headers = {}, fetchImpl = fetch) {
  let last = 'no attempt';
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetchImpl(url, {
        headers: { accept: 'application/json', ...headers },
        signal: AbortSignal.timeout(30000)
      });
      if (response.ok) return await response.json();
      last = 'HTTP ' + response.status + ': ' + (await response.text()).replace(/\s+/g, ' ').slice(0, 250);
      if (response.status === 401 || response.status === 403 || response.status === 404) break;
    } catch (error) {
      last = String(error?.message || error).slice(0, 250);
    }
    if (attempt < 3) await new Promise(resolve => setTimeout(resolve, 700 * attempt));
  }
  throw new Error(last);
}

export async function fetchActiveProducts(fetchImpl = fetch) {
  const tokenPayload = await getJson(AUTH + '/token/anonymous', {}, fetchImpl);
  if (typeof tokenPayload?.token !== 'string' || !tokenPayload.token) throw new Error('Neon Auth returned no anonymous token');
  const headers = { Authorization: 'Bearer ' + tokenPayload.token };
  const columns = 'name,stock,low_at,variant_label,unit,categories(name)';
  const rows = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const url = REST + 'products?active=eq.true&select=' + encodeURIComponent(columns) +
      '&order=name.asc&limit=' + PAGE_SIZE + '&offset=' + offset;
    const batch = await getJson(url, headers, fetchImpl);
    if (!Array.isArray(batch)) throw new Error('Neon returned a non-array product response at offset ' + offset);
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  if (!rows.length) throw new Error('Neon returned no active products; refusing to produce an empty-catalogue stock report');
  return rows.map(row => ({ ...row, category: row.categories?.name || '' }));
}

export function summarizeStock(rows, defaultLow = DEFAULT_LOW) {
  const active = (Array.isArray(rows) ? rows : []).filter(row => row && row.name);
  const tracked = active.filter(row => row.stock !== null && row.stock !== undefined && row.stock !== '' && Number.isFinite(Number(row.stock)));
  const soldOut = tracked.filter(row => Number(row.stock) <= 0);
  const low = tracked
    .filter(row => Number(row.stock) > 0 && Number(row.stock) <= (Number(row.low_at) > 0 ? Number(row.low_at) : defaultLow))
    .sort((a, b) => Number(a.stock) - Number(b.stock) || String(a.name).localeCompare(String(b.name)));
  return { active: active.length, tracked: tracked.length, untracked: active.length - tracked.length, soldOut, low, items: soldOut.length + low.length };
}

const itemLabel = row => {
  const variant = String(row.variant_label || '').trim();
  const unit = String(row.unit || '').trim();
  const detail = variant && variant.toLowerCase() !== 'standard' ? variant : (unit && unit.toLowerCase() !== 'standard' ? unit : '');
  const category = String(row.category || '').trim();
  return String(row.name) + (detail ? ' · ' + detail : '') + (category ? ' — ' + category : '');
};
const list = (rows, render) => rows.slice(0, 40).map(render).join('\n') + (rows.length > 40 ? '\n- …and ' + (rows.length - 40) + ' more' : '');

export function renderStockReport(summary, date = new Date().toISOString().slice(0, 10)) {
  let md = '# Stock report ' + date + '\n\nChecked ' + summary.active + ' active products (' + summary.tracked + ' with stock counts' +
    (summary.untracked ? '; ' + summary.untracked + ' not tracked' : '') + '). ';
  md += summary.items ? '**' + summary.soldOut.length + '** sold out, **' + summary.low.length + '** running low.\n'
    : 'Everything with a stock count is within its configured stock threshold. 🎉\n';
  if (summary.soldOut.length) md += '\n### Sold out (' + summary.soldOut.length + ')\nThese products show as sold out and cannot be ordered.\n' +
    list(summary.soldOut, row => '- ' + itemLabel(row)) + '\n';
  if (summary.low.length) md += '\n### Running low (' + summary.low.length + ')\n' +
    list(summary.low, row => '- ' + itemLabel(row) + ': **' + Number(row.stock) + '** left (threshold ' +
      (Number(row.low_at) > 0 ? Number(row.low_at) : DEFAULT_LOW) + ')') + '\n';
  md += '\nThis report is read-only. Update stock through the Neon admin Catalog tab; storefront pages refresh through the normal publishing workflow.\n';
  return md;
}

async function main() {
  let rows;
  try {
    rows = await fetchActiveProducts();
  } catch {
    // Do not print the anonymous token or request headers.
    console.error('Unable to read live Neon stock data through the anonymous Data API; no report was generated.');
    process.exitCode = 1;
    return;
  }
  const summary = summarizeStock(rows);
  console.log(renderStockReport(summary));
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'items=' + summary.items + '\n');
}

if (process.argv[1] && process.argv[1].endsWith('stock-report.mjs')) main();
