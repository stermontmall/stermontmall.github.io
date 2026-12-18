import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSitemapRows, buildInspectionRows, buildAuditRow, writeSupabaseRows } from './seo-index-supabase.mjs';

test('builds the current product sitemap snapshot with canonical slugs', () => {
  const rows = buildSitemapRows([
    { url: 'https://stermontarcade.co.ke/p/actara-25-wg-8g.html', lastmod: '2026-12-18' },
    { url: 'https://stermontarcade.co.ke/c/insecticides.html', lastmod: '2026-12-18' }
  ], '2026-12-18T06:00:00.000Z');
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0], {
    url: 'https://stermontarcade.co.ke/p/actara-25-wg-8g.html',
    slug: 'actara-25-wg-8g',
    lastmod: '2026-12-18T00:00:00.000Z',
    synced_at: '2026-12-18T06:00:00.000Z'
  });
});

test('stores only successful Google inspections with the Supabase schema', () => {
  const rows = buildInspectionRows([
    { url: 'https://stermontarcade.co.ke/p/a.html', verdict: 'PASS', state: 'Submitted and indexed', crawled: '2026-12-17T09:30:00Z', canonical: '' },
    { url: 'https://stermontarcade.co.ke/p/b.html', error: '429 rate limited', rateLimited: true }
  ], '2026-12-18T06:00:00.000Z');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].url, 'https://stermontarcade.co.ke/p/a.html');
  assert.equal(rows[0].last_crawl, '2026-12-17T09:30:00.000Z');
  assert.equal(rows[0].google_canonical, null);
  assert.equal(rows[0].inspected_at, '2026-12-18T06:00:00.000Z');
});

test('builds a Supabase SEO audit record', () => {
  const row = buildAuditRow({
    inspectedAt: '2026-12-18T06:00:00.000Z',
    issueCount: 3,
    reportMarkdown: '# Report',
    metrics: { checked: 75, indexed: 72, not_indexed: 3 }
  });
  assert.equal(row.audit_date, '2026-12-18');
  assert.equal(row.source, 'google_url_inspection');
  assert.equal(row.issue_count, 3);
  assert.equal(row.metrics.checked, 75);
});

test('writes REST rows in bounded idempotent upsert batches', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return { ok: true, status: 201, text: async () => '' };
  };
  const rows = Array.from({ length: 205 }, (_, index) => ({ url: 'https://example.test/' + index }));
  const saved = await writeSupabaseRows({
    baseUrl: 'https://example.supabase.co/',
    serviceKey: 'test-key',
    table: 'google_index_inspections',
    rows,
    conflictColumn: 'url',
    fetchImpl
  });
  assert.equal(saved, 205);
  assert.equal(calls.length, 3);
  assert.equal(calls[0].url, 'https://example.supabase.co/rest/v1/google_index_inspections?on_conflict=url');
  assert.equal(calls[0].init.headers.Prefer, 'resolution=merge-duplicates,return=minimal');
  assert.equal(JSON.parse(calls[0].init.body).length, 100);
  assert.equal(JSON.parse(calls[2].init.body).length, 5);
});
