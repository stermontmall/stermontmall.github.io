# Stermont Arcade Version 8 — permanent SEO, rendering and indexing addendum

This addendum is non-blocking. It does not change product discovery eligibility, pricing, image verification, stock, or the separate Neon activation step. No SEO or rendering condition may prevent a verified product from being set to `active = true`.

## Description rendering
- Convert supported raw or escaped HTML tags to semantic headings, paragraphs, emphasis and links before rendering.
- Preserve authored heading boundaries. Split sections only on explicit Markdown/HTML headings or standalone authored heading lines; decimal values such as `1.8 EC`, `7.5% SC` and `2.5kg` remain intact.
- Remove complete sentences containing the editorial placeholder phrase "not confirmed"; retain adjacent verified sentences and all other facts.
- Keep product-specific copy dominant. Store-wide payment, delivery, pickup and generic help text belongs in one short shared ordering section, not repeated blocks in every product description.
- Never invent missing specifications, application rates, certifications, compatibility or availability.

## Link contract
- Customer navigation, product cards, WhatsApp links and pack-selector actions use `https://stermontarcade.co.ke/?product=<slug>`.
- Static HTML crawl links use the canonical `https://stermontarcade.co.ke/p/<slug>.html`.
- Every indexable active product receives static links from its category hub and `products.html`, plus at least three related product pages. Products sharing a Neon `variant_group` link to each sibling pack page.
- The graph generator is deterministic and only edits generated `p/*.html` output. Do not hand-edit generated product or category pages.

## Sitemap content timestamps
- `public.products.content_updated_at` is the product-page content timestamp.
- The database trigger advances it when product name, slug, description, price, variant identity, images, product code, SEO metadata or other rendered product facts change. Stock-only and operational housekeeping updates do not advance it.
- `sitemap-products.xml` uses this Neon timestamp for product URL `lastmod`. The sitemap hash-state remains available for non-product URLs.
- Existing rows use `created_at` as a conservative initial baseline because the old schema did not retain a reliable content-only history.

## Post-deploy indexing
- Successful catalogue builds regenerate product pages and `sitemap-products.xml`.
- Changed product URLs are submitted to IndexNow after the generated commit.
- Google Search Console receives the changed sitemap submission immediately after a successful sitemap-changing build (subject to credentials being configured). No Google Indexing API is used.
- Google URL Inspection prioritisation compares each sitemap `lastmod` with its latest Neon `inspected_at`; changed URLs rank ahead of unchanged and never-inspected URLs. The existing per-run Google quota cap remains in place.
- Search-engine submission is a notification, not a guarantee of indexing.

## Current Google coverage check (2026-12-01)

A fresh read of Neon `google_index_inspections` confirms that all nine products below are active and currently report **FAIL — Crawled - currently not indexed** (latest recorded inspections: 2026-11-30). `primagram-gold-500-sc-herbicide-1l` has the same Google coverage state but remains explicitly on hold and is not part of the proposed edits.

## Nine proposed description improvements — approval required before any Neon description edits

No product descriptions are changed by this addendum. Proposed structure only:

1. **42cc Petrol Backpack Sprayer 20L 2.9HP** — Overview with verified 42cc / 2.9HP / 20L identity; specifications; suitable jobs; manual-based operation; maintenance; safety; package contents and ordering. Confirm the 7,500 rpm claim against the machine/manual before using it.
2. **Actellic 300CS 833ml** — Clearly distinguish 300CS from Actellic 50EC; verify capsule-suspension formulation, pirimiphos-methyl 300g/L and PCPB registration from the current label; sections for approved target/settings, pack identity, label-only directions, safety and storage. No invented rates.
3. **Aquarium Test Strips** — Describe only what the pack confirms; add exact test parameters, strip count, instructions and colour-chart guidance only after checking the packaging. Do not assume pH, ammonia or other parameters.
4. **ESTA Kieserit Magnesium Sulphate Fertilizer 50kg** — Correct the joined sentence/heading; use bag-verified guaranteed analysis; explain magnesium and sulphur roles, soil-test context, 50kg pack and storage without inventing application rates.
5. **Haraka WH301 Maize Seeds 2kg** — Verify variety identity, seed treatment, pack/batch and expiry; include planting, maturity, yield or spacing only where the seed pack or authoritative grower guide confirms them.
6. **MAP Mono Ammonium Phosphate Fertilizer 25kg** — Verify the grade and nutrient analysis printed on the bag; explain nitrogen/phosphorus roles, intended crop context, 25kg pack and soil-test guidance. No assumed grade or rates.
7. **Moskill Spira Liquid Vaporizer Refill 25ml** — State prominently that this is a refill, not a complete appliance; confirm compatible device models, distinguish 25ml from 35ml, and include label-based use and safety.
8. **Panthenon 100CS 62.5ml** — Remove repeated pack-size wording and unrelated vaporizer/aerosol instructions; verify formulation, active ingredient, PCPB registration and target pests from the current Kenyan label; no invented dosage.
9. **YaraMila JAVA Fertilizer 50kg** — Verify the bag grade and nutrient analysis (previous listing stated NPK 22-06-12, CaO 2%, MgO 1%, plus sulphur/boron); structure nutrient composition, confirmed crop use, soil-test guidance, pack and storage.

**Hold unchanged:** `primagram-gold-500-sc-herbicide-1l` remains excluded from this review. These are proposals for your approval, not approved database edits.
