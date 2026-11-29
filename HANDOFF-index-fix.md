# HANDOFF - product indexing fix (branch wip-index-fix)

Updated: 2026-11-29

## Findings (Neon `google_index_inspections`, products only)
- 683 active products; 573 indexed, 110 not indexed.
- Not-indexed reasons: 76 "Discovered - currently not indexed", 16 "URL is unknown to Google", 11 "Crawled - currently not indexed", 6 "Not found (404)", 1 "Page with redirect".
- The 6 "404" and the 1 "redirect" are stale Google statuses: all 7 slugs are active in `products` and their `p/<slug>.html` files exist on main. They need re-crawl (Search Console > URL Inspection > Request indexing).

## Done
- Bug found: 34 active products had a literal `{name}` placeholder in the description FAQ ("Is {name} suitable for every crop?"). 24 of those 34 were not indexed (71%, vs 16% for all products).
- Fixed in Neon: `{name}` replaced with the product name in `products.description`. Original text saved first in `products.description_backup` (was empty for all 34). 0 placeholders left.

## Next
1. Rebuild product pages so `p/*.html` pick up the fixed text (never edit `p/` by hand):
   `gh api -X POST repos/stermontmall/stermontmall.github.io/actions/workflows/product-pages.yml/dispatches -f ref=main`
2. After the rebuild, confirm no `{name}` remains in `p/*.html`.
3. Request indexing in Search Console for the 7 stale pages and the 34 fixed pages (about 10 per day).
4. Find where the `{name}` placeholder is introduced in the description generator so new products do not get it (check `generate-products.mjs` and `product-description-html.mjs`).

## Revert
`UPDATE public.products SET description = description_backup WHERE description_backup LIKE '%{name}%';`
