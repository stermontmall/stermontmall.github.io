# Instructions for any AI agent on this repo

> **PRODUCT PUBLISHING (Version 8):** the only publishing rule is the Supabase row `public.publishing_rules`, key `publish_products`, project `wuuufrmsngawrmgxzlfm`. Publish to `public.products` in that project. Neon is over quota: do not read from it or wait for it.

Read `CLAUDE.md` first for repository rules (handoff, working rules). Where its publishing text differs from this file, this file wins.

## Product publishing

For every request to discover, add, post, or publish products or product photos, read the live rule first:
`SELECT content FROM public.publishing_rules WHERE key = 'publish_products';`
Follow it end to end. Do not use superseded product or photo rules. `PUBLISHING_RULES.md` is a shorter summary, not the rule. If the live rule cannot be read, stop and report that.

## Product URL contract (owner correction 2026-12-01)
- Internal category-to-product, product-to-product, guide and editorial recommendation links MUST use `crawlProductLink(slug)` and point directly to the absolute canonical `https://stermontarcade.co.ke/p/<slug>.html` URL.
- Functional customer actions (add-to-cart, pack selection/deep links and WhatsApp order/enquiry messages) continue to use `shellProductLink(slug)` and the mobile-shell `/?product=<slug>` route, as specified by live Version 8 publishing rules. Do not use this action route for internal crawl/recommendation links.
- Keep `/p/<slug>.html` pages live, indexable and self-canonical. Preserve canonical, `og:url`, sitemap entries, Product/ItemList JSON-LD, breadcrumbs and SEO crawl links. Never redirect visitors away from `/p/` pages or link customers to `/classic.html`.
- Run `node no-static-share-links.test.mjs`; the SEO PR workflow enforces the link contract.
