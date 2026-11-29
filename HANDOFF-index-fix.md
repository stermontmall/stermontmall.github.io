# HANDOFF - product indexing fix (branch wip-index-fix)

Updated: 2026-11-29

## Findings (Neon `google_index_inspections`, products only)
- 683 active products; 573 indexed, 110 not indexed.
- Not-indexed reasons: 76 "Discovered - currently not indexed", 16 "URL is unknown to Google", 11 "Crawled - currently not indexed", 6 "Not found (404)", 1 "Page with redirect".
- The 6 "404" and the 1 "redirect" are stale Google statuses: all 7 slugs are active in `products` and their `p/<slug>.html` files exist on main. They need re-crawl (Search Console > URL Inspection > Request indexing).
- Age is the main pattern: 94 of the 110 not-indexed products were created 2026-11-25 to 2026-11-27 (21-25% of those days' products are not indexed yet). Products created 2026-11-23/24 are only 2-4% not indexed. This is mostly Google's crawl queue, not a site fault. No robots or noindex blocks were found.
- Of the 11 "Crawled - currently not indexed", only 2 are thin: `aquarium-test-strips` (140 words) and `haraka-wh301-maize-seeds-2kg` (283 words); the rest are 507-670 words (site average 509). Not rewritten yet: needs accurate product facts, not invented text.

## Done
- Bug found: 34 active products had a literal `{name}` placeholder in the description FAQ ("Is {name} suitable for every crop?"). 24 of those 34 were not indexed (71%, vs 16% for all products).
- Fixed in Neon: `{name}` replaced with the product name in `products.description`. Original text saved first in `products.description_backup` (was empty for all 34). 0 placeholders left.
- Source of the bug: all 34 were created on 2026-11-26 in one batch (2 categories). The same FAQ text is correct on the other 71 products that use it, and no other leftover tokens exist in active descriptions. It looks like a one-off in that batch's script, not a generator bug. No code change needed.
- `product-pages.yml` rebuilds every 30 minutes and commits only when pages changed, so the fixed text should reach `p/*.html` on its own. As of 2026-11-29 16:50 UTC no new bot commit had landed yet (last page commit 00:10 UTC).

## Next
1. After the next bot commit "Update product pages and sitemap" on main, confirm no `{name}` remains in `p/*.html`, e.g. open `p/aquawet-15sl-1l.html`. If it does not rebuild within a couple of hours, trigger it:
   `gh api -X POST repos/stermontmall/stermontmall.github.io/actions/workflows/product-pages.yml/dispatches -f ref=main`
2. Request indexing in Search Console for the 7 stale pages and the 34 fixed pages (about 10 per day).
3. Optionally rewrite the 2 thin descriptions (aquarium-test-strips, haraka-wh301-maize-seeds-2kg) per PUBLISHING_RULES.md, backing up to `description_backup` first.
4. Re-run `seo-index-status.mjs` in a few days; most of the 94 recent products should index on their own.
5. Nothing on this branch needs merging to main (no code changes); keep this note or delete the branch once step 4 is done.

## Revert
`UPDATE public.products SET description = description_backup WHERE description_backup LIKE '%{name}%';`
