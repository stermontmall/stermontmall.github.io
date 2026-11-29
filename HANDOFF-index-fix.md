# HANDOFF - product indexing fix (branch wip-index-fix)

Updated: 2026-11-29 19:45 Africa/Nairobi

## Findings (Neon `google_index_inspections`, products only)
- 683 active products; 573 indexed, 110 not indexed (baseline supplied in existing handoff).
- Not-indexed reasons: 76 "Discovered - currently not indexed", 16 "URL is unknown to Google", 11 "Crawled - currently not indexed", 6 "Not found (404)", 1 "Page with redirect".
- The 6 "404" and the 1 "redirect" are stale Google statuses: all 7 slugs are active in `products` and their `p/<slug>.html` files exist on main. They need re-crawl (Search Console > URL Inspection > Request indexing).
- Age is the main pattern: 94 of the 110 not-indexed products were created 2026-11-25 to 2026-11-27 (21-25% of those days' products are not indexed yet). Products created 2026-11-23/24 are only 2-4% not indexed. This is mostly Google's crawl queue, not a site fault. No robots or noindex blocks were found.
- Of the 11 "Crawled - currently not indexed", only 2 are thin: `aquarium-test-strips` (140 words) and `haraka-wh301-maize-seeds-2kg` (283 words); the rest are 507-670 words (site average 509). Not rewritten yet: needs accurate product facts, not invented text.

## Done before this session
- Bug found: 34 active products had a literal `{name}` placeholder in the description FAQ ("Is {name} suitable for every crop?"). 24 of those 34 were not indexed (71%, vs 16% for all products).
- Fixed in Neon: `{name}` replaced with the product name in `products.description`. Original text saved first in `products.description_backup` (was empty for all 34). 0 placeholders left.
- Source of the bug: all 34 were created on 2026-11-26 in one batch (2 categories). The same FAQ text is correct on the other 71 products that use it, and no other leftover tokens exist in active descriptions. It looks like a one-off in that batch's script, not a generator bug. No code change needed.
- `product-pages.yml` rebuilds every 30 minutes and commits only when pages changed, so the fixed text should reach `p/*.html` on its own.

## Current session progress
- Step 1 check: fetched `main/p/aquawet-15sl-1l.html`; the generated HTML STILL contains literal `{name}` in its FAQ. Do not edit generated files.
- Handoff checkpoint cited previous rebuild observation at 2026-11-29 16:50 UTC (19:50 Africa/Nairobi). At this session's check time (19:39 Africa/Nairobi), the 2-hour fallback threshold had not elapsed; check workflow history / recheck after 21:50 Africa/Nairobi. If still present then, dispatch `product-pages.yml` on main using the owner-provided command.
- OpenSEO Search Console URL Inspection (read-only) checked the seven named stale pages. Four are now already indexed with matching Google/user canonicals: `cytomone-biostimulant-1l`, `introsol-p-25kg`, `plantone-45-sl-100ml`, `sure-grow-high-potassium-1kg`. Two still report 404: `gmluminos-pro-glue-board-fly-catcher`, `grinbelt-vermin-powder-100g`. One still reports redirect: `essie-mugo-cockroach-paste-200g` (Google canonical is `essie-mugo-cockroach-paste-300g`). OpenSEO inspection does not submit "Request indexing".
- Current Search Console inspection also confirms `aquarium-test-strips` and `haraka-wh301-maize-seeds-2kg` are "Crawled - currently not indexed", with Google/user canonicals matching and last crawls 2026-11-23 and 2026-11-25 respectively.
- Live Neon `publishing_rules.publish_products` is Version 8; repository `PUBLISHING_RULES.md` mirror also declares Version 8, despite the user requesting Version 6. The V8 live rule requires 600-800 words and strict fact accuracy; user's explicit 800+ word requirement conflicts with that word range. Need honor user-specified 800+ target without inventing manufacturer/label facts.
- Product data read from Neon: aquarium-test-strips has no identified manufacturer or label source in attributes; its linked source is Maimun Fishing & Tackles (retailer), not the manufacturer. Haraka WH301 has Western Seed Company as manufacturer/brand and official manufacturer product details are available.
- No product description writes have been made in this session yet. Haraka's existing `description_backup` already contains an older, longer version; preserve that backup if appending a snapshot of the current live text before replacing it.

## Next
1. Recheck `main/p/aquawet-15sl-1l.html` after 21:50 Africa/Nairobi. If `{name}` remains, dispatch `product-pages.yml` on main using:
   `gh api -X POST repos/stermontmall/stermontmall.github.io/actions/workflows/product-pages.yml/dispatches -f ref=main`
2. Rewrite the two thin descriptions only when the supporting manufacturer/label facts permit an accurate 800+ word description. Do not use retailer-only claims as manufacturer facts. Before updating, preserve the current description in `description_backup` without destroying any pre-existing backup.
3. Search Console "Request indexing" is a manual UI action; OpenSEO `inspect_urls` only reads status. Request indexing for the two remaining 404 pages and the redirect only after verifying the live canonical targets; the other four named URLs are already indexed. Submit no more than about 10 per day from the UI.
4. Inspect the 34 corrected products in batches of up to 10 and prepare the Search Console URL Inspection links; manually press Request indexing in Search Console.
5. After 3-5 days, run `seo-index-status.mjs` and report indexed count out of 683 (baseline 573).
6. No code changes currently staged; do not merge until all work and tests are complete.

## Revert
`UPDATE public.products SET description = description_backup WHERE description_backup LIKE '%{name}%';`
