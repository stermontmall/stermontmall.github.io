# Instructions for any AI agent on this repo

> **PRODUCT PUBLISHING SOURCE OF TRUTH (Version 8):** Use Neon `stermont.public.publishing_rules` key `publish_products`; the exact repository mirror is `PUBLISHING_RULES.md`. Do not follow superseded product/photo instructions. Publishing on Supabase follows the same rule (sections 18 and 19). Read the live Neon rule first for every publishing task.

Read `CLAUDE.md` first: it holds the full repository rules (product posting, handoff, working rules). The rule below is the same canonical text as in `CLAUDE.md`; it replaces all older conflicting product-posting rules.

## Product publishing — single canonical rule

For every request to discover, add, post, or publish products or product photos, read the root `PUBLISHING_RULES.md` and fetch the live Neon Version 8 source:
`SELECT content FROM public.publishing_rules WHERE key = 'publish_products';`
Neon project: `restless-shape-79120240`, database: `stermont`. If Neon cannot be read, use the exact root-file mirror. Follow Version 8 end-to-end (section 12 is the default workflow); do not use superseded product/photo rules. Supabase publishing follows sections 18 and 19 only. The Version 8 file is the only repository publishing rule.

## Product URL contract (owner correction 2026-12-01)
- Internal category-to-product, product-to-product, guide and editorial recommendation links MUST use `crawlProductLink(slug)` and point directly to the absolute canonical `https://stermontarcade.co.ke/p/<slug>.html` URL.
- Functional customer actions (add-to-cart, pack selection/deep links and WhatsApp order/enquiry messages) continue to use `shellProductLink(slug)` and the mobile-shell `/?product=<slug>` route, as specified by live Version 8 publishing rules. Do not use this action route for internal crawl/recommendation links.
- Keep `/p/<slug>.html` pages live, indexable and self-canonical. Preserve canonical, `og:url`, sitemap entries, Product/ItemList JSON-LD, breadcrumbs and SEO crawl links. Never redirect visitors away from `/p/` pages or link customers to `/classic.html`.
- Run `node no-static-share-links.test.mjs`; the SEO PR workflow enforces the link contract.
