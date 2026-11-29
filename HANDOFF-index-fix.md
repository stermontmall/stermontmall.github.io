# HANDOFF - product indexing fix (branch wip-index-fix)

Updated: 2026-11-29 19:58 Africa/Nairobi (merged: ChatGPT session notes kept, Claude crawl-links work added)

## Findings (Neon `google_index_inspections`, products only)
- 683 active products; 573 indexed, 110 not indexed (baseline supplied in existing handoff).
- Not-indexed reasons: 76 "Discovered - currently not indexed", 16 "URL is unknown to Google", 11 "Crawled - currently not indexed", 6 "Not found (404)", 1 "Page with redirect".
- The 6 "404" and the 1 "redirect" are stale Google statuses: all 7 slugs are active in `products` and their `p/<slug>.html` files exist on main. They need re-crawl (Search Console > URL Inspection > Request indexing).
- Age is the main pattern: 94 of the 110 not-indexed products were created 2026-11-25 to 2026-11-27 (21-25% of those days' products are not indexed yet). Products created 2026-11-23/24 are only 2-4% not indexed. This is mostly Google's crawl queue, not a site fault. No robots or noindex blocks were found.
- Of the 11 "Crawled - currently not indexed", only 2 are thin: `aquarium-test-strips` (140 words) and `haraka-wh301-maize-seeds-2kg` (283 words); the rest are 507-670 words (site average 509). Not rewritten yet: needs accurate product facts, not invented text.
- ROOT CAUSE (structural, added by Claude): the `p/*.html` pages have almost no crawlable internal links. Every customer-facing link on category pages, product pages ("More from Stermont Arcade", related products) and the homepage grid points to `/?product=<slug>` (owner rule in CLAUDE.md), so the only paths to `/p/` are the sitemap, the JSON-LD ItemList and the homepage `seo-links` spread. `seo-related-fill.mjs` was written to fix exactly this ("pages Google has only seen in a sitemap tend to stay Discovered - currently not indexed"), but its cards go through `shellProductLink`, so they link to `?product=` too and do not help. `no-static-share-links.test.mjs` explicitly allows plain `/p/` links inside `<section class="seo-links">`.

## Done before this session
- Bug found: 34 active products had a literal `{name}` placeholder in the description FAQ ("Is {name} suitable for every crop?"). 24 of those 34 were not indexed (71%, vs 16% for all products).
- Fixed in Neon: `{name}` replaced with the product name in `products.description`. Original text saved first in `products.description_backup` (was empty for all 34). 0 placeholders left.
- Source of the bug: all 34 were created on 2026-11-26 in one batch (2 categories). The same FAQ text is correct on the other 71 products that use it, and no other leftover tokens exist in active descriptions. It looks like a one-off in that batch's script, not a generator bug. No code change needed for that bug.
- `product-pages.yml` rebuilds every 30 minutes and commits only when pages changed, so the fixed text should reach `p/*.html` on its own.

## Current session progress (ChatGPT)
- Step 1 check: fetched `main/p/aquawet-15sl-1l.html`; the generated HTML STILL contains literal `{name}` in its FAQ. Do not edit generated files.
- Handoff checkpoint cited previous rebuild observation at 2026-11-29 16:50 UTC (19:50 Africa/Nairobi). At this session's check time (19:39 Africa/Nairobi), the 2-hour fallback threshold had not elapsed; check workflow history / recheck after 21:50 Africa/Nairobi. If still present then, dispatch `product-pages.yml` on main using the owner-provided command.
- OpenSEO Search Console URL Inspection (read-only) checked the seven named stale pages. Four are now already indexed with matching Google/user canonicals: `cytomone-biostimulant-1l`, `introsol-p-25kg`, `plantone-45-sl-100ml`, `sure-grow-high-potassium-1kg`. Two still report 404: `gmluminos-pro-glue-board-fly-catcher`, `grinbelt-vermin-powder-100g`. One still reports redirect: `essie-mugo-cockroach-paste-200g` (Google canonical is `essie-mugo-cockroach-paste-300g`). OpenSEO inspection does not submit "Request indexing".
- Current Search Console inspection also confirms `aquarium-test-strips` and `haraka-wh301-maize-seeds-2kg` are "Crawled - currently not indexed", with Google/user canonicals matching and last crawls 2026-11-23 and 2026-11-25 respectively.
- Live Neon `publishing_rules.publish_products` is Version 8; repository `PUBLISHING_RULES.md` mirror also declares Version 8, despite the user requesting Version 6. The V8 live rule requires 600-800 words and strict fact accuracy; user's explicit 800+ word requirement conflicts with that word range. Need honor user-specified 800+ target without inventing manufacturer/label facts.
- Product data read from Neon: aquarium-test-strips has no identified manufacturer or label source in attributes; its linked source is Maimun Fishing & Tackles (retailer), not the manufacturer. Haraka WH301 has Western Seed Company as manufacturer/brand and official manufacturer product details are available.
- No product description writes have been made in this session yet. Haraka's existing `description_backup` already contains an older, longer version; preserve that backup if appending a snapshot of the current live text before replacing it.

## Claude session 2 (crawl links) - ON THIS BRANCH, NOT MERGED, NOT RUN
No Node or network in the Claude chat sandbox, so none of this was executed.
- `seo-crawl-links.mjs` (new): adds `<section class="seo-links">` with plain `/p/<slug>.html` links for EVERY indexable product to its category page (`c/<cat>.html`), before `</main>`. Idempotent (`<!--stm-crawl-links-->`). Customer-facing links elsewhere stay on `?product=`.
- `seo-crawl-links.test.mjs` (new): temp-folder test of the above.
- `seo-related-fill.mjs`: one added line `import './seo-crawl-links.mjs';` so it runs inside the existing "Top up related-product links" workflow step. No workflow edit (CLAUDE.md rule 5). The file grew by 131 bytes, matching the one added line.

## Next
1. Recheck `main/p/aquawet-15sl-1l.html` after 21:50 Africa/Nairobi. If `{name}` remains, dispatch `product-pages.yml` on main using:
   `gh api -X POST repos/stermontmall/stermontmall.github.io/actions/workflows/product-pages.yml/dispatches -f ref=main`
2. Test the crawl-links change: `git checkout wip-index-fix && node seo-crawl-links.test.mjs`. Then a dry run: `node generate-products.mjs && node seo-related-fill.mjs && STM_CHECK_GENERATED_PRODUCT_PAGES=1 node no-static-share-links.test.mjs && node seo-indexing-guard.test.mjs`, and open `c/adjuvants-growth-regulators.html`: the "All products in this category" list should hold 7 `/p/` links. Do not commit the generated output to the branch. If green, merge `wip-index-fix` to main; the 30-minute build then adds the links to all category pages.
3. Rewrite the two thin descriptions only when the supporting manufacturer/label facts permit an accurate 800+ word description. Do not use retailer-only claims as manufacturer facts. Before updating, preserve the current description in `description_backup` without destroying any pre-existing backup.
4. Search Console "Request indexing" is a manual UI action; OpenSEO `inspect_urls` only reads status. Request indexing for the two remaining 404 pages and the redirect only after verifying the live canonical targets; the other four named URLs are already indexed. Submit no more than about 10 per day from the UI.
5. Inspect the 34 corrected products in batches of up to 10 and prepare the Search Console URL Inspection links; manually press Request indexing in Search Console.
6. After 3-5 days, run `seo-index-status.mjs` and report indexed count out of 683 (baseline 573).

## Revert
- Descriptions: `UPDATE public.products SET description = description_backup WHERE description_backup LIKE '%{name}%';`
- Crawl links: revert the merge commit; the section is regenerated on every build, so the next build removes it.


## 2026-11-29 20:02 Africa/Nairobi - Crawl-links validation blocked (branch wip-index-fix)
- Read first: HANDOFF-index-fix.md, CLAUDE.md, then CLAUDE.md-required HANDOFF-live.md and HANDOFF.md.
- Attempted exact requested checkout/test workflow. Local checkout could not be created: `git clone --branch wip-index-fix --single-branch https://github.com/stermontmall/stermontmall.github.io.git /tmp/stermontmall.github.io` failed with `fatal: unable to access 'https://github.com/stermontmall/stermontmall.github.io.git/': Could not resolve host: github.com`. The sandbox has no GitHub network access.
- Therefore `git checkout wip-index-fix`, `node seo-crawl-links.test.mjs`, and the requested dry-run command were NOT run. No test output is available; no green status can be claimed.
- Read-only source review: fetched seo-crawl-links.mjs, seo-crawl-links.test.mjs, seo-related-fill.mjs, no-static-share-links.test.mjs, seo-indexing-guard.test.mjs and the target category page from branch wip-index-fix. The import is present. The helper filters out pages without stm-id and pages whose robots meta is not indexable, extracts the most-specific category from /c/ breadcrumb links, and inserts an idempotent marked section before </main>. The target category's seven source product pages all currently have index, follow robots directives and a breadcrumb to c/adjuvants-growth-regulators.html.
- Fetched c/adjuvants-growth-regulators.html currently has seven product cards whose customer-facing links use https://stermontarcade.co.ke/?product=...; it does not yet contain the new seo-links section (expected before running the generator/post-processor). Its seven /p/ URLs appear in JSON-LD ItemList, not in a visible link list.
- Not verified: other category pages after generation, generated customer-link invariants across all HTML, no duplicate sections, actual 7-link output, or any test pass. These require the full requested Node dry run.
- No source files changed, no generated files changed, no workflow changed, no product titles changed. Not merged.
- Next: run from a real local checkout with Node installed: `git checkout wip-index-fix && node seo-crawl-links.test.mjs`; then `node generate-products.mjs && node seo-related-fill.mjs && STM_CHECK_GENERATED_PRODUCT_PAGES=1 node no-static-share-links.test.mjs && node seo-indexing-guard.test.mjs`. Inspect generated c/adjuvants-growth-regulators.html for exactly seven /p/ links and verify all other category/customer-link/idempotence conditions before any merge. If green, merge and update this handoff; after the next Update product pages and sitemap bot commit, verify live category output.

## 2026-11-29 20:40 Africa/Nairobi - Crawl-links TESTED (branch wip-index-fix), one gap fixed, NOT merged
- Checkout worked through the session git proxy (shallow clone, read-only); Node 22 available. `node seo-crawl-links.test.mjs` passes.
- `generate-products.mjs` could NOT run: the sandbox cannot reach the Neon REST/Auth hosts ("fetch failed"). So the dry run was done on a scratch copy of the committed `p/` and `c/` pages (generated output was never written to the branch): `node seo-related-fill.mjs` (runs crawl-links), run twice, then `STM_CHECK_GENERATED_PRODUCT_PAGES=1 node no-static-share-links.test.mjs` and `node seo-indexing-guard.test.mjs`. All passed. Second run changed nothing (idempotent). `c/adjuvants-growth-regulators.html` gets exactly 7 `/p/` links. No product listed twice.
- Gap found: `c/mens-fashion.html` and `c/stermont-cars-for-sale.html` are "Category moved" redirect stubs (no `<main>`, noindex), so their 2 products were counted but silently got no link (681 of 683 linked).
- Fix in `seo-crawl-links.mjs`: if a category page cannot take the list, fall back to its parent in `category-parent-map.json` (men's boxer shorts now listed on `c/fashion.html`); stubs are never edited; any product still without a page is named in a `WARNING` line. Test extended for both cases. Result: 682 of 683 linked.
- Still unlinked: `/p/mercedes-benz-cla-200-for-sale-kenya.html` (category `stermont-cars-for-sale` has no parent and its page is a stub). Owner decision: map that category to a live parent in `category-parent-map.json`, or link it from the root `cars-for-sale.html`.
- Not tested: a real `generate-products.mjs` run against live Neon; the live category pages after a bot build.
- Next: owner OK to merge `wip-index-fix` to main. After the next "Update product pages and sitemap" bot commit, check `https://stermontarcade.co.ke/c/adjuvants-growth-regulators.html` for 7 `/p/` links and `c/fashion.html` for the boxer shorts link. Re-run `node seo-crawl-links.test.mjs` from a real checkout if in doubt.
