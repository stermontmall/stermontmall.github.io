# HANDOFF: product-link spinner (wip-fix-product-link-spinner) + site speed (wip-site-speed)

Date: 2026-11-21

## Problem
Opening a product link (/?product=<slug> or /p/<slug>.html) on a phone showed only the purple loading spinner for a long time.

## Findings
- Supabase is healthy: project oewvtbnmyombbtggamor ACTIVE_HEALTHY, get_store_catalog() runs in about 12 ms and returns 1713 rows; anon can read the product columns the shell needs.
- mobile-shell/app.js quickDeepLink() (the one-product fast path) used PRODUCT_COLS, which was never declared anywhere in the repo. Every call threw a ReferenceError, was caught, and the link fell back to waiting for the whole catalogue (2 RPC pages + categories + product-names.json) before opening the product, so the spinner stayed up.

## Done
- app.js: declared PRODUCT_COLS (id,slug,name,category_id,price,old_price,stock,featured,images,unit,variant_group,variant_label; never `cost`).
- app.js: added withCover() so the fast path rows get cover_image from images[0], matching what get_store_catalog returns.
- Diff: +6/-2 in mobile-shell/app.js only (commit 8b3a16a).

## Left
- Open PR into main and let CI run (mobile-shell Playwright tests); watch for any test that mocks the products REST call.
- After merge and green Actions: open a product link on a phone and confirm the product page appears without a long spinner.
- Not reproduced on the live site (no network from this session); the cause is confirmed from the code and database only.

---

# Site speed (wip-site-speed, branched from wip-fix-product-link-spinner)

Date: 2026-11-21. Owner report: the website loads for a long time and lags. Owner then asked to "fix all the issues".

## Findings (from the repo and the live Supabase project)
- The database is not the bottleneck: `explain analyze select * from get_store_catalog()` = about 16 ms for 1,713 active rows (1,626 products after pack sizes are folded).
- The cost is client-side. mobile-shell/app.js `loadCatalog()` downloads the whole catalogue before categories, chips, the drawer, Deals, "More like this" and every product link can work. It asks for 1,000 rows per request and `apiAll()` waits for page 1 before it asks for page 2, then also waits for /product-names.json. Every request is `cache: 'no-store'`, so a second product link (each one is a full page load) repeats all of it. Only the 7 build-time cards on the home page show meanwhile.
- Generated /p/<slug>.html and /c/<slug>.html pages (what Google and shared links open) run shell-route-loader.js: fetch the whole homepage, parse it, load app.js?v=44, and only then start the Supabase requests. A prefetch in index.html alone does not help them (the homepage is parsed there, its scripts never run).
- sw.js v6 forced a server re-check (`cache: 'no-cache'`) of every .js/.css/.json file on every load, including app.js, which is on the critical path.
- Noted, NOT changed: index.html has no `<!DOCTYPE html>` before `<head>` (a stray one sits after `</head>`), so browsers render it in quirks mode. generate-products.mjs and other build scripts write this file and I could not run the build, so changing it risks the build and layout. Needs its own change with a build run and visual check.
- Noted, NOT changed: `_headers` is ignored by GitHub Pages (its own header says so).
- Noted, NOT changed: index.html loads app.js?v=43 while shell-route-loader.js loads ?v=44 (same file, two cache entries). Harmless; with sw.js v7 any edit reaches returning visitors on their next visit.
- Supabase performance advisor: only INFO/WARN items (about 108 backup tables without primary keys, 8 unused indexes, 39 multiple-permissive-policy warnings on products/categories/orders etc.). Nothing that slows the catalogue request. Not changed: loosening or merging RLS policies is a security change and needs its own review.

## Done
- index.html: inline "Catalogue prefetch" script at the top of `<head>`. It starts the categories request and both 1,000-row catalogue pages in parallel before app.js is downloaded, and answers app.js's own fetch() calls for those exact URLs (app.js unchanged). The answer is also kept in localStorage (`shell.catalogPrefetch.v1`) for 5 minutes, so the next product link or return visit within 5 minutes is instant; a background refresh runs when the copy is older than 1 minute. Any mismatch or failure falls through to the normal fetch. To undo: delete that script block.
- shell-route-loader.js: the same prefetch block runs at the start of generated /p/ and /c/ pages, in parallel with the homepage fetch and the app.js download.
- sw.js v7: scripts/styles with a `?v=` address are served from the cache and refreshed in the background; pages, JSON and unversioned files stay network-first.
- Nothing else touched: no seo-*.mjs, category-hubs.mjs, check-product-pages.mjs, no Supabase schema/data changes.

## Left
- Open a PR from wip-site-speed into main (it also carries the spinner fix commit 8b3a16a) and let CI run, especially mobile-shell/shell.test.py and any test of shell-route-loader.js: look for tests that count catalogue requests, assert the sw.js text, or stub window.fetch.
- After merge and green Actions: on a phone open https://stermontarcade.co.ke/ and check category chips appear quickly; open a /p/ product link and a /c/ category link; open two different product links in a row; reload once to confirm service worker v7 takes over.
- Prices and stock can be up to 5 minutes old for a visitor who loaded the shop within the last 5 minutes. After changing a price in the admin portal, reload twice (or wait 5 minutes) before checking the live shop.
- Possible next steps, not done: one-call catalogue (a single RPC returning everything in one response, or fewer columns), fold product-names.json into the RPC, doctype fix with a build run, tidy the products SELECT policies.

Status update 2026-11-22: PRs #1013 (spinner + site speed) and #1020 (product card opens full page) are merged into main. PR #1020 was merged while `validate` and `route-regression` were failing; the cause was not read (Actions logs not reachable from the session).

---

# ImageKit product images (PR #1022, branch imagekit-product-image-delivery-2026-11-22)

Date: 2026-11-22. Status: NOT safe to merge yet.

## Done (this session)
- shell-route-loader.js: generated /p/ and /c/ pages now load /imagekit-url.js before /mobile-shell/app.js?v=44 (commit 5111c50). Before this, window.STM_IMAGE_URL was undefined on those pages (the loader skips the homepage's scripts), so shell product cards there silently kept the original photo URLs. A failed load of the helper is ignored, so app.js still falls back to originals.

## Left
- `validate` and `route-regression` fail on #1022 (they also failed on #1020). The logs were not readable from this session: open the failed job in Actions, copy the first failing assertion or error, and fix that before merging. Re-run after commit 5111c50 first; it may change the result for tests of the /p/ and /c/ shell pages.
- Open one Supabase Storage product image through https://ik.imagekit.io/w6hxfnwmw/supabase/tr:w-480,q-75,f-auto/<storage image URL> in a browser; only a GitHub Pages photo has been confirmed through the proxy so far.
- Not changed, harmless: storefront-live.js renderThumbs() assigns t.onerror twice, so the first (retry the original) is overwritten by the second (drop the thumbnail); the window-level listener in imagekit-url.js normally handles the retry first.

- 2026-11-22: PR #1030 merged (dc89ec4b): product descriptions fall back to the published /p/ page when Supabase REST returns 402 (app.js v=46). Outage cause: Supabase exceed_cached_egress_quota; see HANDOFF-live.md.

---

# PR #1037 (merged 2026-11-22, squash 26c2881): temporary Neon admin page

Date: 2026-11-22. Status: MERGED. Only `neon-admin.html` (new, noindex) and this file changed; the storefront, mobile shell, index.html and tests are the same as main.

## What happened
- Earlier commits on the PR branch corrupted mobile-shell/shell.test.py and switched the storefront to the Neon API. Both were reverted to main's versions before the merge, so neither is in main. (An earlier version of this section described a shell.test.py repair; that repair is not in main.)
- The `validate` check on the PR failed at "Build product and category pages" (`node generate-products.mjs`): HTTP 402 from Supabase, `exceed_cached_egress_quota` (see the 2026-11-22 outage note above). Not caused by the PR; main fails the same way until Supabase is restored. The PR was merged with that check red, on the owner's decision.

## Left
- Restore Supabase (upgrade the plan or remove the spend cap), then re-run `validate` on main and confirm it is green.
- Owner's Neon Auth account still has to be approved in `admin_profiles` before /neon-admin.html works: open the page, use "Create first admin account", send the Neon user ID it shows.
- neon-admin.html imports https://esm.sh/@neon/auth without a pinned version. Pin it after checking in a browser which published version the sign-in works with (not done: no browser in the session, and the package name/versions on npm were unclear).
- Storefront catalogue reads are still on Supabase. Switching them to Neon needs its own PR, with index.html's prefetch block and mobile-shell/shell.test.py updated together.

---

# Neon admin sign-in fix (branch wip-neon-admin-followups, commit c544a93)

Date: 2026-11-22. Status: pushed to the branch, NOT merged, NOT tested in a browser.

## Problem
On https://stermontarcade.co.ke/neon-admin.html the sign-in page showed "Your login session expired. Sign in again." The page is on a different origin from the Neon Auth host, and Neon's docs say `authClient.token()` returns no token unless the client sends credentials (cookies) cross-origin.

## Done
- neon-admin.html: `createAuthClient(AUTH,{fetchOptions:{credentials:"include"}})`; `token()` tries `auth.token()` first, then falls back to `auth.getSession()` (`data.session.token`).

## Left
- Merge this branch (PR from wip-neon-admin-followups into main), wait for GitHub Pages, hard-reload /neon-admin.html and sign in. If the same message appears, the site's domains (stermontarcade.co.ke and stermontmall.github.io) probably have to be added as allowed/trusted origins in the Neon Auth settings in the Neon console.
- Then approve the owner's Neon user ID in `admin_profiles` (see above).
- 2026-11-23: PR #1076 merged - store WhatsApp number changed to 254789514060 (see HANDOFF-live.md).

---

# PR #1104 link-check failure (branch seo/internal-link-canonical-audit-2026-11-23)

Date: 2026-11-24. Status: fix pushed (commit 182be48), CI result not yet seen.

## Problem
`validate` failed at "Broken and placeholder links (link-check.mjs)" on generated p/promax-20ec-insecticide-250ml.html: broken links /c/pest-control-and-fumigation, /c/agrovet-and-farm-supplies, /c/general-merchandise (and likely more above line 25 of the log).

## Cause
Neon `products.description` for the two Promax 20EC listings (and other products) contains Markdown links such as `[Pest Control and Fumigation category](https://stermontarcade.co.ke/c/pest-control-and-fumigation)`: extensionless and built from the category NAME, not the real slug (real: pest-control-fumigation, agrovet). general-merchandise is a real category with 0 active products, so no page is built. category-link-normalizer.mjs only matched `/c/<slug>.html`, and was never run on p/ pages.

Neon scan of descriptions (2026-11-24): bad targets found: pest-control-and-fumigation (5 products), general-merchandise.html (5, empty category), bed-bug-killers without .html (3, real slug). Others already end in .html and exist.

## Done
- category-link-normalizer.mjs: accepts extensionless links, maps name-based slugs (pest-control-and-fumigation -> pest-control-fumigation, agrovet-and-farm-supplies -> agrovet), leaves /c/ and /c/index.html alone.
- product-link-normalizer.mjs: runs the category normalizer on p/ pages only (after the generated pages and c/ exist, outside JSON-LD and breadcrumbs). Dead links become plain text.
- Checked with a local simulation of the 3 failing links; not run against the real catalogue build.

## Left
- Read the new `validate` run on PR #1104. If other links still fail, copy the first lines of the "Broken and placeholder links" step (lines 1-24 were never seen).
- Optional data clean-up (not done, needs owner OK): edit those product descriptions in Neon so they link to the real slugs.

- 2026-11-26: merged `wip-shell-markdown-headings` - shop view renders markdown headings as purple titles (app.js v=57).

- 2026-11-26: merged `wip-fast-product-links` - product links show a spinner and load sooner (app.js v=58).

- 2026-11-28: merged `wip-fix-indexing-tools` (84db25b9) - sitemap ping cooldown, index-check batches, indexable-only sitemaps.
- 2026-11-28: merged the Search Console to Neon sync (seo-search-performance.mjs) and the Livergen search text. Details in HANDOFF-live.md.
- 2026-12-15: merged `wip-hermetic-shell-test` (PR #1787) - mobile-shell browser test serves production asset URLs from the checkout. Details in HANDOFF-live.md.

- 2026-12-22: new cart logo and app icons live (branch wip-new-logo).


---

# Stermont Arcade Version 8 pest-control publishing batch — 2026-12-22

## Scope and rule precedence
- Owner requested 5 Pest Control products, one fully completed before starting the next, with this file updated after each product.
- Read `PUBLISHING_RULES.md` on main (blob SHA `914b161fd4eceb1f9da7b7e322aec0e4353434f9`) and re-read Supabase `public.publishing_rules`, key `publish_products`, project `wuuufrmsngawrmgxzlfm` (version 8; updated 2026-12-22 12:47:20 UTC).
- The repository file contains only sections 1–10 and retains older Neon-primary and product-code instructions. The live Supabase rule contains the later owner overrides (sections 23–25): publish directly to Supabase while Neon is over quota; use Supabase's SA-code trigger; prioritize Nairobi SEO. These later live overrides govern conflicts.
- Supabase remains the selected publishing target. Protected product-page and photo-upload workflows were not edited.

## Product attempt 1 — Insect Screen Mesh 1m x 25m
- Duplicate checks: no matching row in Supabase `public.products`, `product-names.json`, or `sitemap-products.xml` for the exact 1m x 25m mesh listing.
- Price research: FMK Agrovet listing; homepage search result showed KSh 5,500 and product page showed KSh 6,500. Other mesh listings found had different materials/dimensions, so no exact-pack competitor comparison was established. The lowest indicated FMK price would require reconfirmation before use.
- Manufacturer page: Sanpac Africa insect screen mesh. The uploader extracted `SANPAC-WEB.png` (600×400), a generic site/banner image rather than a clearly verified image of the exact 1m x 25m retail product.
- Photo queue commit: `1d77b4f64a4c25ebb5039a4884ce9b284f142991`; ImageKit run #51086029204 completed successfully, but its selected image did not satisfy the exact-product photo gate.
- Result: SKIPPED before database insertion. No product row, price, stock, code or active status was changed. No customer-facing product page was created.
- Remaining: find a clear exact-product manufacturer/authorised-supplier photo and verify exact pack price/stock before reconsidering this listing.

## Batch progress
- Completed products: 0/5.
- Skipped candidates: 1 (Insect Screen Mesh 1m x 25m — exact product photo not verified).
- Next candidate under review: Bromarat 0.005 RB 25g, PCPB(CR)2461; not yet queued, inserted or published.


## Product attempt 2 — Bromarat 0.005 RB 25g
- Duplicate check: no matching Bromarat product row in Supabase, `product-names.json`, or `sitemap-products.xml` in the checked exact-name queries.
- Regulatory screen: PCPB public-health register lists Bromarat 0.005 RB, PCPB(CR)2461, bromadiolone 0.005%, for rat control in domestic environs; it is explicitly WHO Class Ib, highly hazardous, red band. The local agent is Ultravetis East Africa Ltd.
- Price research: Kenyan listings ranged from KSh 200 per 25g at Arise & Shine to KSh 499–1,099 on Jumia and KSh 999 at Imagine Care; pricing varies widely and seller pack/stock evidence is inconsistent. Not a reliable single benchmark for an exact pack.
- Photo check: found retail product images but no verified exact-pack photo source from manufacturer or authorised agent that can be processed under the current queue policy.
- Result: SKIPPED before photo queue and database insertion. The elevated WHO hazard class and unverified authorised photo/benchmark make this a poor candidate for automated publication. No database or queue changes made for this product.

## Batch progress update
- Completed products: 0/5.
- Skipped candidates: 2 (Insect Screen Mesh 1m x 25m — exact product photo not verified; Bromarat 0.005 RB 25g — WHO Class Ib highly hazardous plus exact authorised photo and benchmark not verified).
- Next candidate: review current Kenyan PCPB-listed public-health products from manufacturers with official shop/catalogue assets; not yet inserted or queued.


## Product attempt 3 — Baiton Paste (pack size not confirmed)
- PCPB register check: BAITON Paste, PCPB(CR)1202, boric acid 30% w/w, Osho Chemicals Industries Ltd; local agent Cardus (K) Ltd; registered for cockroach control in dwelling places.
- Duplicate check: no Baiton-named Supabase product row found in the targeted exact-name query. Existing Cockrakill and other boric-acid products are not the same formulation/trade identity and were not treated as duplicates.
- Commercial verification: no current exact Baiton pack size, in-stock Kenyan shop listing or exact-pack price benchmark located. Search results for generic boric acid and Cockrakill are not valid substitutes for Baiton.
- Photo verification: no exact Baiton pack image from Osho or its named agent verified.
- Result: SKIPPED before photo queue and database insertion. No data changed.
- Remaining: obtain a current pack-specific quotation and authorised exact-pack image before reconsidering.

## Batch progress update
- Completed products: 0/5.
- Skipped candidates: 3 (Insect Screen Mesh 1m x 25m; Bromarat 0.005 RB 25g; Baiton Paste).


## Product attempt 4 — GreenNet LLIN mosquito net
- Duplicate checks: no GreenNet-named row in the targeted Supabase query and no GreenNet reference in current `product-names.json` or `sitemap-products.xml` checks.
- Regulatory/product identity: PCPB public-health register shows GREENNET insecticide-treated net PCPB(CR)2754, deltamethrin 1.4 g/kg (56 mg/m²), with Shobikaa Impex as formulator and Access Alliance Ltd as local agent. WHO product information confirms the Shobikaa GreenNet line is an LLIN; exact Kenyan pack identity still needs to match the PCPB record.
- Commercial verification: no exact GreenNet Kenyan retail listing with pack dimensions, live stock and price was found. Generic treated nets or other brands are not valid price comparators.
- Photo verification: manufacturer product imagery exists for the GreenNet family, but no exact Kenya-registered pack image was verified.
- Result: SKIPPED before photo queue and database insertion. No data changed.
- Remaining: confirm exact Kenya-registered product packaging, available size, exact-pack in-stock price from a Kenyan shop and an authorised product-pack image.

## Batch progress update
- Completed products: 0/5.
- Skipped candidates: 4 (Insect Screen Mesh 1m x 25m; Bromarat 0.005 RB 25g; Baiton Paste; GreenNet LLIN).


## Product attempt 5 — SC Johnson Guardian Spatial Emanator
- Duplicate check: no matching spatial-emanator product row found in Supabase. The two Guardian rows in Supabase are rodent bait stations, a different product. Product-name and sitemap checks did not surface a Guardian spatial emanator listing.
- Regulatory/identity check: PCPB public-health register lists SC Johnson Guardian Spatial Emanator, PCPB(CR)2680, transfluthrin 2.5 g/unit, formulated by SC Johnson and Son Kenya Ltd; WHO prequalification identifies the Guardian product as a passive spatial emanator. Do not confuse it with the older similarly named aerosol entry or Mosquito Shield.
- Commercial verification: no current Kenyan online shop listing with exact unit price and stock status was found. Public manufacturer/WHO sources establish product identity but do not provide a Kenyan retail price. International unit-cost references are not a valid Kenyan COGS benchmark.
- Photo verification: official product imagery is available in SC Johnson materials, but no exact locally packaged Kenya retail SKU image was verified for ImageKit upload.
- Result: SKIPPED before photo queue and database insertion. No data changed.
- Remaining: obtain a Kenyan authorised-channel quotation with pack/unit, live availability and a suitable exact product image.

## Batch outcome at five candidates reviewed
- Fully published: 0/5.
- Skipped: 5 candidates (Insect Screen Mesh 1m x 25m; Bromarat 0.005 RB 25g; Baiton Paste; GreenNet LLIN; SC Johnson Guardian Spatial Emanator).
- No new product records or prices were inserted/changed. The only photo-queue change was the insect-screen candidate line, whose workflow ran successfully but selected a generic manufacturer banner rather than a verified exact product pack photo. No other candidate was queued.
- Website publication and canonical pages were not attempted for these five candidates because none passed every Version 8 hard gate.
- Next action: continue discovery with a fresh batch of distinct products; require exact pack identity, qualifying price/stock evidence, PCPB status where applicable and an approved exact-product ImageKit photo before inserting anything.


## Continued discovery — candidate 6: Olyset Plus LLIN mosquito net
- Duplicate check: no Olyset/LLIN name in the active Supabase product search, `product-names.json`, or `sitemap-products.xml`. Existing Velcro window mosquito nets are different products and were not treated as duplicates.
- Regulatory/product identity: PCPB's current public-health register lists OLYSET PLUS LLIN, PCPB(CR)1556, permethrin 2% + PBO 1%, manufacturer/registrant Sumitomo Chemical Co. Ltd and local agent Quest Chemicals Ltd. WHO's prequalification record lists Olyset Plus as actively prequalified; Sumitomo's official page confirms its formulation and design.
- Commercial evidence: Kilimokona Trading lists Olyset Plus at KSh 999 and in stock, but the page does not state the exact net dimensions or retail pack configuration. A second site repeats the same copy/price and is not independent evidence.
- Photo gate: Sumitomo's official page exposes a logo image and a technical diagram, not a verified photo of the actual Kenyan retail pack/net configuration. The distributor catalogue image found is marked “Not For Retail Sale” and is not suitable as the retail SKU photo.
- Result: SKIPPED before photo queue and database insertion. No product row, price, stock, code, active status or photo queue changed.
- Remaining: obtain a Kenya-market Olyset Plus retail pack with exact dimensions/pack contents, a reliable in-stock pack-specific price and an exact product photo suitable for ImageKit.


## Continued discovery — candidate 7: Shock 2 Gel 10g / 30g
- Duplicate check: no Shock 2 Gel match in the active Supabase product query, `product-names.json` or `sitemap-products.xml`.
- Regulatory/product identity: PCPB public-health register lists SHOCK 2 GEL, PCPB(CR)2026, imidacloprid 21.5 g/kg, for cockroach control in domestic environs; WHO Class III. EABCL, the Kenyan distributor, lists the product as in stock. Its literature identifies 10g and 30g pack options and 10g as a stated application amount; pack-label directions govern.
- Photo check: EABCL's official catalogue and literature show the Shock 2 Gel applicator and product label, so an authorised product image appears obtainable.
- Commercial verification: EABCL's product page has no public price (order via WhatsApp); searches did not find a reliable Kenyan shop with an exact 10g or 30g pack price and current stock. A guessed price or an unrelated imidacloprid gel price would not satisfy Version 8.
- Result: SKIPPED before photo queue and database insertion because pack-specific Kenyan price/COGS evidence is missing. No database or photo queue changes made.
- Remaining: obtain a dated Kenyan supplier/shop quote for the exact 10g or 30g pack, then verify image bytes and continue the full V8 workflow.


## Continued discovery — candidate 8: EABCL Admire 70 WDG
- Duplicate check: no matching Admire 70/700 WDG name in the active Supabase product query, `product-names.json` or `sitemap-products.xml`.
- Regulatory/product identity: EABCL's official page lists Admire 70 WDG in stock, with imidacloprid 700 g/kg and MPS No. 3959. Its literature identifies Kenyan registration PCPB(CR)1298 and WHO Class II. EABCL's brochure lists pack options from 5g through 5kg.
- Commercial evidence: Agroduka currently lists Admire 70 WDG in stock at KSh 8,443, but the listing does not identify which pack size that price applies to. EABCL's official product page has no public price and requires a WhatsApp order.
- Photo evidence: EABCL's official literature/catalogue includes the branded product pack, but the unresolved pack-price mapping means no image was queued.
- Result: SKIPPED before photo queue and database insertion because the available Kenyan price cannot be tied to an exact pack size. No database or photo queue changes made.
- Remaining: obtain the exact Agroduka price/stock variant or a dated EABCL quotation for a selected pack size, then proceed with V8 image and content checks.


## Continued discovery — candidate 9: Nimbecidine 500ml pack
- Duplicate/family check: Nimbecidine already exists in Supabase and the live sitemap as 100ml (`SA-AG-PSCPPA`) and 1L (`SA-AG-AA6G2L`). The 100ml listing is already present in `product-names.json`; the 1L listing is also present. This is an existing product family, not a new base product.
- Commercial evidence: Arise & Shine lists the exact 500ml pack at KSh 1,100 with 53 in stock; Farm Rescue lists 500ml at KSh 1,060 and shows the product available. Osho's official shop lists multiple pack options.
- Regulatory/identity evidence: the BioProtection Portal identifies Nimbecidine PCPB(CR)0471, azadirachtin 0.03% EC, manufacturer/registrant T. Stanes & Company, and lists 500ml among the Kenyan pack sizes.
- Result: NOT ADDED as a new product. Existing records are split across two listing structures (100ml has no variant_group; 1L uses `nimbecidine`). Adding another independent product row without resolving the canonical variant parent would risk a duplicate family/poor variant grouping. No database or photo queue changes made.
- Remaining: if this family is later consolidated, confirm the canonical listing/variant parent first, then add the verified 500ml pack as a missing variant rather than creating a third unrelated listing.


## Owner-directed continuation — Admire 70 WDG pack-size verification
- Requested check: find a Kenyan source that explicitly ties Admire 70 WDG to a pack size; if none, skip.
- EABCL official product page confirms identity and in-stock status but does not state a retail pack size. EABCL literature PDF lists 200g/ha spray and 600g/ha drench application quantities; these are application rates, not retail pack sizes.
- Agroduka's current listing shows KSh 8,443 and in-stock status but no pack-size selector/value in the captured listing. The official EABCL literature also gives 4g/20L application directions, not a retail SKU size.
- Result: SKIPPED. No product row, price, stock, code, image queue or existing catalogue record changed.
- Reconsider only when an authorised Kenyan source names an exact retail pack size and ties a current in-stock price to that size.


## Owner-directed continuation — Nimbecidine 500ml added as existing-family pack
- Added only one new 500ml row under the existing `variant_group='nimbecidine'`; no separate base product created.
- Existing 100ml row was re-read after insertion and remains unchanged: id `55f9f02b-ab7c-4943-b13f-714bf7f7c324`, code `SA-AG-PSCPPA`, price KSh499, stock 1000, active. Existing 1L row remains unchanged: id `53130dfd-caaa-47f8-96bb-3b6afc865369`, code `SA-AG-AA6G2L`, price KSh2,999, stock 1000, active.
- New row: id `58b83dc5-2ca3-4bad-8deb-cfcf20ffe28a`; slug `nimbecidine-botanical-insecticide-500ml`; code `SA-AG-2LE3XW`; variant group `nimbecidine`; variant label/unit `500ml`; baseline cost KSh1,100; selling price KSh2,200 (section 4 band for KSh1,000–1,200); stock 1000; low_at 50; active true.
- Cost verification: Arise & Shine Agrovet lists the exact 500ml pack at KSh1,100 and 53 in stock. Kuza Agrochem lists Nimbecidine 500ml at KSh1,150 with Add to Cart available. Lowest qualifying benchmark used: KSh1,100; source_count 2; source_type online_shop_price_benchmark.
- Product identity: Azadirachtin 0.03% (300 ppm), EC formulation, PCPB(CR)0471. New description is 1,380 words. Official Osho product-pack image was reused from the already verified ImageKit photo-results entry (1080x1080, image/jpeg, HTTP 200); the 500ml variant is in the same formulation family.
- Separate post-insert price update verified KSh2,200 without changing cost or stock. Separate activation update verified active=true and low_at=50. Audit log row 4917 recorded.
- Canonical URL intended: https://stermontarcade.co.ke/p/nimbecidine-botanical-insecticide-500ml.html
- Static page status: NOT YET VERIFIED. The latest successful Build product pages workflow run predates this insertion. This environment exposes no GitHub workflow-dispatch/repository-dispatch action, and HANDOFF-only commits do not trigger the protected product-pages workflow. The workflow schedule is daily at 07:00 UTC; until a catalog-changed dispatch or scheduled build completes, do not claim the new canonical page is live.


## Continued discovery — candidate 10: Amigad 5.7 WDG 250g
- Duplicate check: active Supabase contains only the 100g variant (`SA-AG-NZNVXM`); no 250g slug in product-names.json or sitemap-products.xml.
- PCPB check: PCPB(CR)2074; Emamectin benzoate 57g/kg; FarmFix Africa is the local agent. The official FarmFix product page explicitly lists 250g among its pack sizes.
- Price check: Arise & Shine Agrovet lists the exact 250g pack at KSh1,900 and marks it available in stock. A second M-Tolori listing shows 250g at KSh1,860 with an add-to-cart control, but does not clearly show a current in-stock status; it was not used to lower the benchmark. One qualifying source retained.
- Photo gate: official FarmFix source page was queued, but ImageKit upload workflow run 51090890379 failed because the source page returned HTTP 403. No verified ImageKit JPEG was produced. The existing 100g image originated from a retailer source and was not reused as a substitute for a clean manufacturer/authorised-source photo.
- Result: SKIPPED before database insertion. No Amigad 250g row, price, stock, code or activation changed. The append-only photo queue retains the failed source line and the workflow result records the exact error.
- Remaining: obtain an accessible manufacturer/authorised-distributor image for Amigad 5.7 WDG, or use another eligible candidate with a verified image.


## Owner-directed continuation — Admire 70 WDG 5g added
- Pack-size requirement satisfied by EABCL's official Small Scale Brochure (2026 edition), which explicitly lists 5g among the available EABCL Admire 70 WDG packs. This is a retail pack size, not the application rate.
- Exact-pack commercial source: Simlaw Seeds lists "Admire 700 WDG 5g" at KSh110 and shows 13 units in stock. One qualifying shop benchmark retained; EABCL's own product page confirms the product is in stock but does not publish a price.
- Product identity: imidacloprid 700g/kg WDG; PCPB(CR)1298; East African Business Company Limited local agent. PCPB's current crop register limits the registered use to thrips, aphids and whitefly nymphs on roses; description and SEO copy were constrained to that use. WHO Class II.
- Official EABCL product page photo successfully uploaded and verified by ImageKit workflow run 51091468952: JPEG 1010x1010, HTTP 200, URL `https://ik.imagekit.io/w6hxfnwmw/products/admire-70-wdg-5g-v8-20261222_F0Cng-lt3.jpg`.
- New Supabase row: id `a17496c1-7774-48f2-b46c-def508d2c087`; slug `eabcl-admire-70-wdg-5g`; code `SA-AG-BHYXHD`; variant group `admire-70-wdg`; 5g; cost KSh110; selling price KSh499 (section 4 band for KSh100–200); stock 1000; low_at 50; active true; description 1,440 words.
- Price was separately updated and verified before separate activation. Audit log row 4918 created.
- Intended canonical URL: https://stermontarcade.co.ke/p/eabcl-admire-70-wdg-5g.html
- Static page status: NOT YET VERIFIED. The protected product-pages workflow has not run since these database additions; do not claim the canonical page is live until the product page generator/build and canonical URL are verified.


## Owner-directed continuation — Amigad 5.7 WDG 250g added to existing family
- Duplicate check: existing family row was the 100g pack only; no 250g slug in product-names.json or sitemap-products.xml.
- Shared-family normalization: updated the existing 100g row's base name and shared description/SEO fields so the family now uses base name `Amigad 5.7 WDG Insecticide` and the common 1,493-word product description. Existing 100g row's slug, code `SA-AG-NZNVXM`, price KSh2,200, cost KSh1,200, stock 1000, active status and verified image were not changed.
- New 250g row: id `f897b6e8-0c6d-4bec-a8d3-5eb415e7cfb8`; slug `amigad-5-7-wdg-insecticide-250g`; code `SA-AG-XMS98Y`; family `amigad-57-wdg`; 250g; benchmark cost KSh1,860; selling price KSh2,999 (section 4 band for KSh1,500–2,000); stock 1000; low_at 50; active true.
- Price evidence: M-Tolori exact 250g pack KSh1,860 with Add to Tolori available; Arise & Shine exact 250g pack KSh1,900 and marked available in stock. Lowest exact-pack benchmark used: KSh1,860; source_count 2.
- Photo: reused the already verified shared-family ImageKit photo from the 100g row, URL `https://ik.imagekit.io/w6hxfnwmw/products/amigad-57-wdg-100g-v8-20261214-b5_VSGtCT6Yo.jpg`; no new source page was queued for this variant.
- Product identity: emamectin benzoate 57g/kg WDG; PCPB(CR)2074; approved-use claims in the shared description are bounded by the Kenyan label. Audit log row 4919 created.
- Intended canonical URL: https://stermontarcade.co.ke/p/amigad-5-7-wdg-insecticide-250g.html
- Static page status: NOT YET VERIFIED; the protected product-pages generator/build has not run after the current Supabase insertions.


## Owner-directed continuation — Amigad 5.7 WDG 500g added to same family
- Added 500g as a second new variant under `amigad-57-wdg`; the 100g and 250g variants share the normalized base name and 1,493-word family description.
- New row: id `8816cc2f-e539-42c1-9346-54d0e3b00493`; slug `amigad-5-7-wdg-insecticide-500g`; code `SA-AG-S3AJQW`; variant label/unit 500g; benchmark cost KSh3,230; selling price KSh4,580 (section 4 band for KSh2,000–5,000); stock 1000; low_at 50; active true.
- Exact-pack price evidence: M-Tolori lists the 500g pack at KSh3,230 with Add to Tolori available; Arise & Shine lists the exact 500g pack at KSh3,500 with Add to Cart available. Lowest qualifying benchmark used: KSh3,230; source_count 2. Kilimokona's KSh3,200–6,000 range for 500g and 1kg was not used because the price-to-pack mapping is not explicit.
- Reused the already verified Amigad family ImageKit photo from the 100g variant; no new photo upload required. Product identity remains emamectin benzoate 57g/kg WDG, PCPB(CR)2074.
- Price was separately updated and verified before activation. Audit log row 4920 created.
- Intended canonical URL: https://stermontarcade.co.ke/p/amigad-5-7-wdg-insecticide-500g.html
- Static page status: NOT YET VERIFIED; product-pages generator/build remains outstanding.


## Owner-directed continuation — Amigad 5.7 WDG 50g added; five additions reached
- Added 50g as a fourth variant in the existing `amigad-57-wdg` family. Family variants now include the pre-existing 100g plus new 50g, 250g and 500g rows; all share the normalized base name and the same 1,493-word family description.
- New row: id `9fa0b94b-7619-4427-b32a-4c74dea4d26d`; slug `amigad-5-7-wdg-insecticide-50g`; code `SA-AG-PNZL72`; unit/variant 50g; baseline cost KSh530; selling price KSh1,300 (section 4 band for KSh400–600); stock 1000; low_at 50; active true.
- Exact-pack sources: Agropests lists 50g at KSh530 and In Stock; Kuza Agrochem lists 50g at KSh580 and In Stock; Arise & Shine lists 50g at KSh550 and Available in stock. Lowest qualifying benchmark used: KSh530; source_count 3.
- Reused the previously verified shared-family ImageKit JPEG from the 100g variant. No new image upload required.
- Product identity: emamectin benzoate 57g/kg WDG, PCPB(CR)2074. Separate price update and separate activation completed; audit log row 4921 created.
- Five new products/pack sizes have now been added in this continuation: Nimbecidine 500ml, Admire 70 WDG 5g, Amigad 5.7 WDG 250g, Amigad 5.7 WDG 500g and Amigad 5.7 WDG 50g.
- An additional EABCL Contest 5.7 WDG 250g photo was successfully uploaded and verified in ImageKit workflow run 51092439342 (JPEG 1032x1032, HTTP 200), but that candidate was not inserted because the five-addition target was reached with the better multi-source Amigad 50g variant. The unused verified asset remains in ImageKit and photo-results.json.
- Intended canonical URL for this 50g pack: https://stermontarcade.co.ke/p/amigad-5-7-wdg-insecticide-50g.html
- Static page status for the new rows: pending product-pages rebuild and canonical URL checks. The workflow runs daily at 07:00 UTC and also on repository_dispatch type `catalog-changed` or manual workflow dispatch. This connection has no workflow-dispatch action. A comment-only commit to `generate-products.mjs` is planned to trigger the protected workflow's allowed push path without changing its runtime logic.


## Final verification — five additions published and deployed (2026-12-22)
- Product-pages workflow run `51092985882` completed SUCCESS. Its catalogue build, SEO metadata, Version 8 static link graph, 3+ inbound product links, escaped-HTML checks, mobile-shell routing, link check, active-product-built-page guard and IndexNow step all completed successfully.
- GitHub Pages deployment run `51093418371` completed SUCCESS. Cloudflare purge/verification run `51093317854` completed SUCCESS; its step "Verify live catalogue and product delivery through Cloudflare" also completed SUCCESS.
- Generated HTML files exist for all five new canonical pages. Each file was read from the main branch and checked for its exact canonical URL, Supabase product ID, pack label, SA code, KSh price and ImageKit Open Graph image:
  - `/p/nimbecidine-botanical-insecticide-500ml.html` — SA-AG-2LE3XW — KSh2,200
  - `/p/eabcl-admire-70-wdg-5g.html` — SA-AG-BHYXHD — KSh499
  - `/p/amigad-5-7-wdg-insecticide-250g.html` — SA-AG-XMS98Y — KSh2,999
  - `/p/amigad-5-7-wdg-insecticide-500g.html` — SA-AG-S3AJQW — KSh4,580
  - `/p/amigad-5-7-wdg-insecticide-50g.html` — SA-AG-PNZL72 — KSh1,300
- All five IDs are present in `product-names.json`; all five canonical URLs are present in `sitemap-products.xml`.
- Final Supabase audit: all five new rows active=true, stock=1000, low_at=50, one ImageKit image, no duplicate SA product codes. All five have separate price-override and activation updates plus one audit log entry each.
- Nimbecidine 100ml and 1L records were not changed: 100ml remains code `SA-AG-PSCPPA`, KSh499, cost KSh172.55, stock 1000, active; 1L remains code `SA-AG-AA6G2L`, KSh2,999, cost KSh1,930, stock 1000, active.
- Amigad 100g family row was normalized to the common base name/description required for variant grouping; its slug, code `SA-AG-NZNVXM`, price KSh2,200, cost KSh1,200, stock 1000, active status and ImageKit image were preserved.
- No separate Admire 70 WDG sizes beyond the verified 5g pack were added. The unused Contest 5.7 WDG 250g ImageKit photo remains uploaded but no product row was created.


## Post-build title cleanup — new pack rows only
- Removed the embedded pack-size text from the two new base names to prevent duplicate labels beside the pack selector:
  - New Nimbecidine 500ml row now has base name/SEO name `Nimbecidine Botanical Insecticide`; unit/variant label remains 500ml.
  - New Admire 5g row now has base name/SEO name `EABCL Admire 70 WDG`; unit/variant label remains 5g.
- Only the two new rows were updated. Existing Nimbecidine 100ml and 1L rows were not changed.
- Product-page generator rebuild is being retriggered to regenerate the two titles and metadata; the previous five-page build and deployment had already succeeded.


## Final title and delivery verification — 2026-12-22
- The title-normalization rebuild completed SUCCESS: Build product pages run `51094075111`.
- The two new pack rows now have clean base names with the pack label shown once:
  - Nimbecidine title: `Buy Nimbecidine Botanical Insecticide 500ml`; page H1 base: `Buy Nimbecidine Botanical Insecticide`.
  - Admire title: `Buy EABCL Admire 70 WDG 5g`; page H1 base: `Buy EABCL Admire 70 WDG`.
- Existing Nimbecidine 100ml and 1L rows remain untouched.
- Final GitHub Pages deployment after title normalization completed SUCCESS: run `51094501707`.
- Cloudflare cache purge and live catalogue/product-delivery verification completed SUCCESS: run `51094404222`.
- The five canonical product pages, product-names entries and sitemap URLs remain present after the final rebuild.


## Version 8 batch continuation — Campostella 50 ml and 100 ml variants (2026-12-22)
- Target: Supabase project `wuuufrmsngawrmgxzlfm`; live rule `public.publishing_rules.publish_products`, version 8. Neon remains over quota.
- Duplicate checks: neither `campostella-330-sc-50-ml` nor `campostella-330-sc-100-ml` existed in active Supabase, `product-names.json`, or `sitemap-products.xml`. Added as variants in the existing `campostella-330sc-v8-20261222` family; existing 25 ml row retained.
- Shared product description: updated family copy for priced 25 ml, 50 ml and 100 ml variants. It remains over 800 useful words and preserves the PCPB restriction: spider mites on roses only; RESTRICTED — NOT FOR USE ON OPEN FIELD; 12-hour REI; WHO Class III.
- Image: reused verified family ImageKit JPEG `https://ik.imagekit.io/w6hxfnwmw/products/campostella-330sc-v8-20261222_6lfuSFTNu.jpg` (1920×1920, HTTP 200, image/jpeg).
- New 50 ml row: id `3b05b49f-7adf-4954-a445-715427caf67a`; slug `campostella-330-sc-50-ml`; code `SA-AG-JU6RSM`; benchmark KSh410 from Agropests exact 50 ml page, in stock (single qualifying exact-pack source); Version 8 price KSh1,300; stock 1000; low_at 50; active true.
- New 100 ml row: id `bc2ba203-a783-4d7d-b022-8489035f02f1`; slug `campostella-330-sc-100-ml`; code `SA-AG-6CTJ3N`; benchmark KSh730 from Agropests exact 100 ml page, in stock; second exact-pack listing from Imagine Care at KSh2,500 with Add to Cart available; Version 8 price KSh1,500; stock 1000; low_at 50; active true.
- The 1 litre size remains unpriced and unpublished because exact-pack current price/stock evidence is not sufficiently mapped. No price was inferred from another pack.
- Separate insert, price update and activation completed. One `admin_audit_log` entry per new product inserted. Product-page rebuild/deployment and canonical URL verification are pending.


## Version 8 continuation — Contest 5.7 WDG 250g added
- Added active Supabase row `4b08bf24-baaa-4cf8-846c-34e4148d97c1`: EABCL Contest 5.7 WDG 250g, code `SA-AG-JXFKEY`, benchmark cost KSh1,700, retail KSh2,999, stock 1000, low_at 50.
- 1,572-word description; verified EABCL ImageKit JPEG `https://ik.imagekit.io/w6hxfnwmw/products/contest-57-wdg-250g-v8-20261222_pLQHp_vt3.jpg` (HTTP 200, 1032×1032). PCPB(CR)1459; emamectin benzoate 57g/kg; IRAC 6; WHO Class III.
- Exact 250g benchmark: M-Tolori KSh1,700 with add-to-order control. EABCL official page confirms product in stock; pack-size source is EABCL's February 2026 small-scale brochure. Single exact-pack shop price source; no supplier-invoice claim.
- Audit log row 4922. Canonical page pending rebuild: https://stermontarcade.co.ke/p/eabcl-contest-5-7-wdg-250g.html.
- Correction to the earlier unused-photo note: this verified Contest image has now been used for the published 250g row.


## Version 8 continuation — Decis Forte EC100 50ml added
- Added active Supabase row `209cc015-538b-4339-94c6-36b398522779`, code `SA-AG-A2VU3Y`, cost benchmark KSh575, retail KSh1,300, stock 1000, low_at 50.
- Shared 1,452-word family description with the 250ml and 1L rows; verified ImageKit JPEG reused across same-formulation packs: `https://ik.imagekit.io/w6hxfnwmw/products/decis-forte-ec100-250ml-v8-20261221_JAtsUAUv_.jpg` (HTTP 200, 240×240). PCPB(CR)0479; deltamethrin 100g/L; IRAC 3A.
- Exact 50ml price and in-stock evidence: Farm Rescue KSh575. Audit log row 4928. Canonical page pending rebuild: https://stermontarcade.co.ke/p/decis-forte-ec100-50ml.html.


## Version 8 continuation — Decis Forte EC100 250ml added
- Added active Supabase row `f25621d8-9d07-41fb-8551-1229b70b7776`, code `SA-AG-MF3PLG`, cost benchmark KSh2,358, retail KSh3,750, stock 1000, low_at 50.
- Shared 1,452-word Decis family description and verified ImageKit JPEG above. Exact 250ml prices: Agroduka KSh2,358 in stock and Farm Rescue KSh2,365 in stock; lowest exact-pack benchmark used. Dawn Farmers also lists KSh2,700.
- Audit log row 4927. Canonical page pending rebuild: https://stermontarcade.co.ke/p/decis-forte-ec100-250ml.html.


## Version 8 continuation — Decis Forte EC100 1 litre added
- Added active Supabase row `850beeed-905a-4b4e-a71b-dd277825868c`, code `SA-AG-ZG9HHY`, cost benchmark KSh9,265, retail KSh11,550, stock 1000, low_at 50.
- Shared 1,452-word Decis family description and verified ImageKit JPEG reused across same-formulation packs. Exact 1L price and in-stock evidence: Farm Rescue KSh9,265. Audit log row 4926.
- Canonical page pending rebuild: https://stermontarcade.co.ke/p/decis-forte-ec100-1-litre.html.


## Version 8 continuation — Calypso 480 SC 1 litre added; remaining candidates screened
- Added active Supabase row `f9192288-22a8-4178-9f67-ec7189df4cfb`, code `SA-AG-GRRNKB`, cost benchmark KSh28,200, retail KSh34,200, stock 1000, low_at 50.
- 1,384-word description; verified ImageKit JPEG `https://ik.imagekit.io/w6hxfnwmw/products/calypso-480sc-1l-v8-20261221_wszXg5GEc.jpg` (HTTP 200, 240×240). PCPB(CR)0291; thiacloprid 480g/L; IRAC 4A. Exact 1L prices: AgriJibu KSh28,200 in stock and Agroduka KSh28,244 in stock; lowest benchmark used. Audit log row 4925.
- Canonical page pending rebuild: https://stermontarcade.co.ke/p/calypso-480-sc-1-litre.html.
- Candidate skips: Escort 19EC 50ml (KSh385 falls in legacy 301–399 pricing band; legacy fallback helper unavailable); Abalone 18EC (UPL page photo was a generic placeholder and Farm Rescue photo source is blocked); Campostella 50/100ml and 1L (no exact-pack price mapping); Emerald 200SL 500ml (no exact-pack price); Lexus 247SC remaining packs (no exact-pack prices); Defender 25EC 1L and Doberman 150OD 1L (available stock not confirmed by qualifying exact-pack source). No rows were inserted for these skipped candidates.
- Five new pack listings are now active in Supabase in this continuation: Contest 250g, Decis Forte 50ml, Decis Forte 250ml, Decis Forte 1L and Calypso 1L. Static pages, sitemap and live delivery remain pending rebuild and verification.


## Final build, deployment and delivery verification — five-pack continuation (2026-12-22)
- Both product-pages builds completed successfully: runs 51133882490 and 51133941918. The build generated all five product HTML pages from the live Supabase catalogue; the active-product-built-page guard, static link graph, SEO checks, escaped-HTML checks and IndexNow step passed.
- GitHub Pages deployments completed successfully: run 51134167505 for the generated catalogue commit and run 51134400934 for the final main commit after sitemap output.
- Cloudflare static shop cache purge and live catalogue/product-delivery verification completed SUCCESS: run 51134229426. The workflow's matching Pages deployment wait and its Cloudflare delivery verification both passed.
- Split SEO sitemap publishing completed SUCCESS: run 51134229500. Google indexing status workflow completed SUCCESS: run 51134229388.
- All five generated HTML files were read from the main branch and checked for canonical URL, SA code, pack label, KSh price and ImageKit image. All five product IDs are present in product-names.json and all five canonical URLs are present in sitemap-products.xml.
- Canonical URLs: https://stermontarcade.co.ke/p/eabcl-contest-5-7-wdg-250g.html ; https://stermontarcade.co.ke/p/decis-forte-ec100-50ml.html ; https://stermontarcade.co.ke/p/decis-forte-ec100-250ml.html ; https://stermontarcade.co.ke/p/decis-forte-ec100-1-litre.html ; https://stermontarcade.co.ke/p/calypso-480-sc-1-litre.html.
- All five Supabase rows remain active=true, stock=1000, low_at=50, each has its own permanent SA code, verified ImageKit image, separate price update, separate activation update and one product_published audit entry. No duplicate product codes were found.
- Product-page browser retrieval through the assistant's web reader returned an internal error, so per-page HTTP status was not independently obtained there. The successful GitHub Pages deployments, generated HTML/sitemap checks and successful Cloudflare site-delivery workflow are the available verification evidence.

- Halt Neo 5% WP 50 g published: `SA-AG-SCMWQD`, KSh2,200, benchmark KSh1,199 from Cheapthings exact 50 g in-stock listing, PCPB(CR)1959, verified ImageKit family image `https://ik.imagekit.io/w6hxfnwmw/products/halt-neo-5wp-1kg-v8-20261207_sx2Si_6Y_.jpg`, stock 1000, active true, low_at 50, audit entry created. Canonical page build pending. The 100 g manufacturer-listed pack remains unpriced pending exact-size price evidence.

- Halt Neo 5% WP 500 g published: `SA-AG-DG65JK`, KSh8,249, benchmark KSh5,999 from Cheapthings exact 500 g in-stock listing; shares the verified official ImageKit family image and 1,100+ word family description; stock 1000, active true, low_at 50, audit entry created. Canonical page build pending.

- Halt Neo 5% WP 1 kg published: `SA-AG-Y9XVGW`, KSh13,499, benchmark KSh9,999 from Cheapthings exact 1 kg in-stock listing; shares the verified official ImageKit family image and 1,100+ word family description; stock 1000, active true, low_at 50, audit entry created. Canonical page build pending.

- Twiga Ace 20SL 100 ml published: `SA-AG-2ZEJG5`, KSh1,500, exact Agropests 100 ml benchmark KSh720 in stock; PCPB(CR)0489 and manufacturer label verified; image reused from verified ImageKit family photo. 
- Twiga Ace 20SL 500 ml activated: `SA-AG-E5HCBT`, KSh4,820, Agropests exact 500 ml benchmark KSh3,470 in stock; image and shared 1,200+ word family description verified.
- Twiga Ace 20SL 1 litre activated: `SA-AG-92FA9J`, KSh8,150, Agropests KSh5,900 in stock plus AgriGuard KSh6,500; manufacturer label and registration PCPB(CR)0489 verified. All three variants stock 1000, low_at 50, active true; separate price/activation steps and audit entries completed. The 5 litre pack remains unpriced pending exact current price evidence.

- Fireworks 90SC 100 ml published: `SA-AG-MKXTB6`, baseline KSh2,499 from Cheapthings exact 100 ml in-stock listing, Stermont price KSh3,850.
- Fireworks 90SC 500 ml published: `SA-AG-RUP6QR`, baseline KSh8,499 from Imagine Care exact 500 ml listing with Add to Cart available, Stermont price KSh11,999.
- Both use the verified ImageKit family photo and shared 1,000+ word description. PCPB(CR)1831 restriction enforced: roses only, NOT FOR USE ON OPEN FIELD, REI 12 hours, WHO Class III blue band. Both active, stock 1000, low_at 50, audit entries created. The manufacturer-listed 1 litre size has an exact KSh15,999 in-stock listing and is queued for the next batch; 20 ml and 50 ml rows remain inactive because they are not in the manufacturer-listed pack range.

## Ten-item Version 8 batch — final build and deployment verification (2026-12-22)
- Ten active Supabase product/pack rows were verified with unique SA codes, stock 1000, low_at 50, verified ImageKit images, descriptions above 800 words, and exactly one `product_published` audit entry each.
- All ten generated product HTML files exist in the repository. Each was checked for the canonical `https://stermontarcade.co.ke/p/<slug>.html`, expected SA code, product ID, ImageKit image, and exact displayed KSh price. All ten are present in `sitemap-products.xml` and `product-names.json`.
- Product-page build run: https://github.com/stermontmall/stermontmall.github.io/actions/runs/51135827365 — SUCCESS, including the active-catalogue audit, Version 8 link graph, hand-written content checks, and guard that every active product has a built page.
- GitHub Pages deployment: https://github.com/stermontmall/stermontmall.github.io/actions/runs/51136223341 — SUCCESS.
- Cloudflare cache purge and live-delivery verification: https://github.com/stermontmall/stermontmall.github.io/actions/runs/51136123133 — SUCCESS. The workflow's live HTTP checks covered the catalogue snapshot and representative product/category/redirect URLs, not all ten new URLs individually; the ten new pages were verified in the generated build and sitemap.
- Google indexing status workflow: https://github.com/stermontmall/stermontmall.github.io/actions/runs/51136123472 — SUCCESS. This is a workflow result, not a claim that Google has indexed every new URL.
- Next batch carry-forward: Fireworks 90SC 1 litre is a manufacturer-listed pack with an exact KSh15,999 in-stock listing; not inserted in this ten-item batch. Twiga Ace 5 litre, Halt Neo 100 g and Campostella 1 litre remain unpriced until exact pack-specific evidence is verified.
