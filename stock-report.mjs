// Stermont Arcade - read-only daily low-stock and sold-out report from Neon PostgreSQL.
// Requires NEON_DATABASE_URL and the PostgreSQL client (psql); no product rows are changed.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const DEFAULT_LOW = 5;
const SQL = 'SELECT COALESCE(json_agg(json_build_object(' +
  "'name', p.name, 'stock', p.stock, 'low_at', p.low_at, 'variant_label', p.variant_label, 'unit', p.unit, 'category', c.name" +
  ') ORDER BY p.name, p.variant_label), ' + "'[]'::json" + ')::text ' +
  'FROM public.products AS p LEFT JOIN public.categories AS c ON c.id = p.category_id ' +
  'WHERE p.active IS TRUE;';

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

function main() {
  const databaseUrl = process.env.NEON_DATABASE_URL;
  if (!databaseUrl) {
    console.error('Stock report requires the NEON_DATABASE_URL GitHub Actions secret.');
    process.exitCode = 1;
    return;
  }
  let raw;
  try {
    raw = execFileSync('psql', ['-v', 'ON_ERROR_STOP=1', '-qAt', '-c', SQL, databaseUrl], {
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024
    }).trim();
  } catch {
    // Do not print the psql error object: it can include the connection string.
    console.error('Unable to read live Neon stock data. Check the NEON_DATABASE_URL secret and PostgreSQL client.');
    process.exitCode = 1;
    return;
  }
  let rows;
  try {
    rows = JSON.parse(raw || '[]');
    if (!Array.isArray(rows)) throw new Error('Expected an array');
  } catch {
    console.error('Neon stock query returned invalid JSON; no report was generated.');
    process.exitCode = 1;
    return;
  }
  const summary = summarizeStock(rows);
  console.log(renderStockReport(summary));
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'items=' + summary.items + '\n');
}

if (process.argv[1] && process.argv[1].endsWith('stock-report.mjs')) main();
