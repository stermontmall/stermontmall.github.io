const validDate = value => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

export function buildSitemapRows(entries, syncedAt = new Date().toISOString()) {
  return entries.filter(entry => entry?.url && entry.url.includes('/p/')).map(entry => {
    const slug = new URL(entry.url).pathname.split('/').filter(Boolean).pop()?.replace(/\.html$/i, '') || '';
    return {
      url: entry.url,
      slug,
      lastmod: validDate(entry.lastmod),
      synced_at: syncedAt
    };
  }).filter(row => row.slug);
}

export function buildInspectionRows(results, inspectedAt = new Date().toISOString()) {
  return results.filter(result => result?.url && !result.error && !result.rateLimited).map(result => ({
    url: result.url,
    verdict: result.verdict || 'UNKNOWN',
    coverage_state: result.state || 'Unknown',
    last_crawl: validDate(result.crawled ? (/^\\d{4}-\\d{2}-\\d{2}$/.test(result.crawled) ? result.crawled + 'T00:00:00Z' : result.crawled) : null),
    google_canonical: result.canonical || null,
    inspected_at: inspectedAt,
    raw: result
  }));
}

export function buildAuditRow({ inspectedAt = new Date().toISOString(), issueCount = 0, reportMarkdown = '', metrics = {} }) {
  return {
    audit_date: inspectedAt.slice(0, 10),
    source: 'google_url_inspection',
    issue_count: issueCount,
    report_markdown: reportMarkdown,
    metrics
  };
}

export async function writeSupabaseRows({
  baseUrl, serviceKey, table, rows, conflictColumn = null, fetchImpl = fetch, batchSize = 100
}) {
  if (!Array.isArray(rows) || rows.length === 0) return 0;
  const base = baseUrl.replace(/\/$/, '');
  const query = conflictColumn ? '?on_conflict=' + encodeURIComponent(conflictColumn) : '';
  const prefer = conflictColumn ? 'resolution=merge-duplicates,return=minimal' : 'return=minimal';
  for (let offset = 0; offset < rows.length; offset += batchSize) {
    const batch = rows.slice(offset, offset + batchSize);
    const response = await fetchImpl(base + '/rest/v1/' + table + query, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        authorization: 'Bearer ' + serviceKey,
        'content-type': 'application/json',
        Prefer: prefer
      },
      body: JSON.stringify(batch),
      signal: AbortSignal.timeout(30000)
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error('Supabase ' + table + ' write failed (HTTP ' + response.status + '): ' + detail.slice(0, 240));
    }
  }
  return rows.length;
}
