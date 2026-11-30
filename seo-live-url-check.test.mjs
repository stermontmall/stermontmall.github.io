import test from 'node:test';
import assert from 'node:assert/strict';
import { extractProductUrls, parsePage, summarize, formatReport } from './seo-live-url-check.mjs';

test('extracts only Stermont product sitemap URLs', () => {
  const xml = '<urlset><url><loc>https://stermontarcade.co.ke/p/a.html</loc></url><url><loc>https://evil.test/p/x.html</loc></url><url><loc>https://stermontarcade.co.ke/about.html</loc></url></urlset>';
  assert.deepEqual(extractProductUrls(xml), ['https://stermontarcade.co.ke/p/a.html']);
});
test('reads canonical and title from a page', () => {
  const page = '<html><head><title>Example Product</title><link rel="canonical" href="https://stermontarcade.co.ke/p/example.html"></head></html>';
  assert.deepEqual(parsePage(page), { canonical: 'https://stermontarcade.co.ke/p/example.html', title: 'Example Product' });
});
test('summarizes HTTP statuses and errors', () => {
  const result = summarize([{status:200},{status:404},{status:null,error:'timeout'}]);
  assert.equal(result.total, 3);
  assert.equal(result.counts['200'], 1);
  assert.equal(result.counts['404'], 1);
  assert.equal(result.counts.ERROR, 1);
  assert.equal(result.non200.length, 2);
  assert.match(formatReport([{status:404,url:'https://stermontarcade.co.ke/p/a.html',location:'',canonical:'',error:''}]), /404/);
});
