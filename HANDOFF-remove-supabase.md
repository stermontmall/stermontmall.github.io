# HANDOFF: remove Supabase (branch wip-remove-supabase)

Updated: 2026-11-30.

## !! READ FIRST: THIS BRANCH IS STALE AGAINST main (found 2026-11-30) !!
`wip-remove-supabase` was cut from main commit 37f141d on 2026-11-23. Since then main has moved a long way (Neon checkout, storefront-neon.html, neon-admin-orders.html, catalog-snapshot.json, product-names.json, order-emails.js, checkout-deferred.v2.js, sitemap-products.xml, merchant-feed.xml, new tests, etc.). Several files this branch still carries NO LONGER EXIST on main: `site-links.js`, `product-trust.js`, `storefront-live.js`, `catalog-v10.js`, `account-panel.js`, `kili-pages.js`, `sw.js`.
- DO NOT MERGE this branch into main as it is: it would bring back deleted files and undo recent Neon work.
- The 2026-11-30 edits to `site-links.js` and `product-trust.js` on this branch therefore do not help main. Discard them with the rest of the stale files.
- Next session: create a NEW branch from current main (for example `wip-remove-supabase-2`), carry over only the deletions that main still lacks (see list below), and redo the clean-up from main's real inventory. Re-check main first, because it keeps changing.

## What main still contains that mentions Supabase (GitHub code search on main, 2026-11-30; some hits may be harmless wording, check each)
- Client/page files: `img-protect.js`, `shell-route-loader.js`, `checkout-deferred.js`, `checkout-deferred.v2.js`, `index.html`, `products.html`, `account.html`, `privacy.html`, `privacy-policy.html`, `imagekit-url.js`.
- Admin scripts: `admin-insights.js`, `admin-bulk.js`, `admin-extras.js`, `admin-quotations.js`, `admin-services.js`, `admin-photo-ai.js`, `admin-service-media.js`.
- Build/automation scripts: `generate-products.mjs`, `seo-rich-content.mjs`, `link-check.mjs`, `neon-extras.mjs`, `neon-automation-sync.mjs`, `scripts/restore-catalog-from-pages.mjs`, `tools/add-alagzi-2.mjs`.
- Root SQL still on main: `setup-admin-extras.sql`, `setup-search.sql`, `setup-service-quotes.sql`, `setup-client-quotations.sql`. Archive folder still on main: `removed/daraja-20261112/`.
- Workflows: `price-watch.yml`, `uptime.yml`, `render-batch-06.yml`, `daily-sales-leads.yml`, `site-audit.yml`, `product-pages.yml`, `verify-pricing-pr.yml`, `seo-pr-quality.yml`.
- Docs and tests: AGENTS.md, CLAUDE.md, HANDOFF*.md, PUBLISHING_RULES.md, docs/*, handoffs/*, `chatgpt-photo-upload-openapi.json`, imagekit-url.test.mjs, seo-indexing-guard.test.mjs, price-watch.test.mjs, admin-service-media.test.py, mobile-shell/shell.test.py.
- main has no `supabase/` folder already.

## Owner requirements (unchanged)
- Remove all Supabase code, references, generated artifacts, setup instructions and workflows; the deleted Supabase project is not to be restored. Never commit credentials.
- Exit gate: executable code and generated customer-facing pages contain no Supabase URLs, SDKs, keys or calls; docs/archive may keep clearly labelled migration references.
- Owner confirmation 2026-11-23: preserve existing features and move their backend to Neon behind authenticated server APIs; never expose a Neon connection string in browser code; do not silently retire features.
- Work on a branch, merge only when build and CI pass; the live site must not be affected until then (owner asked 2026-11-30).
- Keep product-page rules: JSON-LD `priceCurrency: "KES"`, ISO-8601 `validFrom`, brand `Stermont Arcade`, never create `/blog/`.

## Earlier work on this stale branch (for reference only)
- Deleted `supabase/`, early root SQL, `removed/daraja-20261112/` (commit d84b4a1), `.github/workflows/keep-supabase-alive.yml`, and five root setup SQL files (commit 5ee5301). Check whether main still has each of these before repeating them.
- 2026-11-30: `site-links.js` (d9c4d60) and `product-trust.js` (527cf74) edited here; not applicable to main (files absent there).

## Neon (verified 2026-11-30)
- Project `restless-shape-79120240` (`stermont-arcade-temporary`), AWS eu-central-1, Postgres 17, admin access. Earlier counts (23 Nov): 93 categories, 3 orders, 3 reviews, 2 admin profiles, 0 products; buckets `product-photos`, `service-media`; function `photoupload` deployed. Re-check, since main has changed since.

## Work status
- Phase 1 (Supabase removal): NOT done on main. Next step is a fresh branch from main (see above).
- Repository-wide zero-match scan: NOT PASSED. Build and GitHub Actions: NOT VERIFIED.
- Phase 2 (Neon replacements for any capability still pointing at Supabase): not started.
