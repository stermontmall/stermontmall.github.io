-- PROPOSED SQL ONLY — do not run until owner approval.
-- Schema verified: public.publishing_rules(key text, version integer, title text, content text, updated_at timestamptz).
-- This appends the V8 permanent gates to the existing row while preserving all current rule text.
UPDATE public.publishing_rules
SET version = version + 1,
    title = 'STERMONT ARCADE — PRODUCT DISCOVERY & LIVE PUBLISHING (VERSION 8 — ENFORCED GATES)',
    content = content || E'\n\nVERSION 8 PERMANENT AUTOMATED ENFORCEMENT GATES (2026-12-01)\n'
      || E'- Before activation, normalize supported HTML/Markdown and split only on explicit standalone headings; decimal values such as 1.8 EC and 2.5kg are never section delimiters.\n'
      || E'- Missing/conflicting core identity/specifications or placeholders (not confirmed, TBC, details pending, unknown) force quality hold with active=false. Never invent missing facts.\n'
      || E'- Human-facing product links use https://stermontarcade.co.ke/?product=<slug>; static crawl links use canonical https://stermontarcade.co.ke/p/<slug>.html.\n'
      || E'- Each active indexable product needs inbound static crawl links from its category hub, products directory, at least three relevant related products, and sibling pack-size variants.\n'
      || E'- CI blocks escaped HTML, unrendered Markdown links, missing/invalid canonicals and insufficient crawl-link coverage.\n'
      || E'- Consolidate generic M-Pesa/delivery/pickup/FAQ boilerplate; keep unique verified product content dominant.\n'
      || E'- sitemap-products.xml lastmod comes from the actual Neon content-change timestamp, never the build timestamp.\n'
      || E'- After successful deploy, submit changed sitemaps to GSC, submit changed canonical /p/ URLs to IndexNow, and prioritise URLs where sitemap lastmod > last_inspected_at in read-only URL Inspection. Never use Google Indexing API for product pages.\n',
    updated_at = now()
WHERE key = 'publish_products';
-- Expected: exactly one row updated. Review diff and trigger interactions before execution.
