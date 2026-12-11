// Stermont Arcade - tells Google Search Console to re-read all site sitemaps (automatic Google recrawl nudge).
// Uses the official Search Console API (sitemaps.submit). No installs needed (Node 18+).
// Secrets (GitHub > Settings > Secrets and variables > Actions):
//   GSC_SERVICE_ACCOUNT_JSON  the full JSON key of a Google service account that is an Owner in Search Console
//   GSC_PROPERTY              your property exactly as Search Console shows it, e.g. sc-domain:stermontarcade.co.ke
//                             or https://stermontarcade.co.ke/  (URL-prefix properties must end with a slash)
import { createSign } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const SITE = 'https://stermontarcade.co.ke';
const SITEMAPS = [`${SITE}/sitemap-index.xml`, `${SITE}/sitemap.xml`, `${SITE}/sitemap-products.xml`, `${SITE}/sitemap-categories.xml`, `${SITE}/sitemap-static.xml`, `${SITE}/sitemap-images.xml`, `${SITE}/services/sitemap-services.xml`, `${SITE}/pest-control/sitemap.xml`];
const raw = process.env.GSC_SERVICE_ACCOUNT_JSON, property = process.env.GSC_PROPERTY;
if (!raw || !property) {
  console.error('Google sitemap submission is NOT configured. Add repository Actions secrets GSC_SERVICE_ACCOUNT_JSON and GSC_PROPERTY, then rerun this workflow.');
  console.error('Failing this job deliberately so GitHub Actions cannot report a green indexing run when Google was never contacted.');
  process.exit(1);
}

const key = JSON.parse(raw);
const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const head = b64({ alg: 'RS256', typ: 'JWT' });
const claim = b64({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/webmasters', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
const sig = createSign('RSA-SHA256').update(`${head}.${claim}`).sign(key.private_key, 'base64url');

const tok = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${sig}` }) }).then(r => r.json());
if (!tok.access_token) { console.error('Google sign-in failed:', JSON.stringify(tok)); process.exit(1); }

let failed = 0;
const outcomes = [];
for (const sm of SITEMAPS) {
  const url = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(property)}/sitemaps/${encodeURIComponent(sm)}`;
  const r = await fetch(url, { method: 'PUT', headers: { authorization: `Bearer ${tok.access_token}`, 'content-length': '0' } });
  const text = await r.text();
  console.log(r.ok ? `Submitted ${sm}` : `FAILED ${sm}: ${r.status} ${text}`);
  // neon-automation-sync.mjs (sitemap mode) reads exactly these three fields.
  outcomes.push({ sitemap_url: sm, http_status: r.status, response_text: text.slice(0, 500) });
  if (!r.ok) failed++;
}
writeFileSync('google-sitemap-results.json', JSON.stringify(outcomes, null, 2) + '\n');
process.exit(failed ? 1 : 0);

// Version 8: force a Google sitemap resubmission after publishing STM-002534 through STM-002564 on 2026-11-30.

// Version 8: force Google sitemap resubmission after publishing STM-002565 through STM-002573 on 2026-11-30.
