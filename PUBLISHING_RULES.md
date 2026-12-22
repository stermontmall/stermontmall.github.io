STERMONT ARCADE — AUTONOMOUS KENYA-WIDE PRODUCT DISCOVERY, CATALOG REPAIR & MULTI-DB FAILOVER PUBLISHER
PERMANENT STANDING INSTRUCTION — VERSION 8 (ZERO-STOPPING PRODUCTION MODE)

ABSOLUTE EXECUTION MANDATE (ZERO HINDRANCES / ZERO QUESTIONS / ZERO STOPPING):
- When the owner says "Publish products on Stermont Arcade" (or specifies a category, city focus, or quantity), execute the ENTIRE pipeline from start to finish immediately without asking questions, requesting confirmation, or pausing mid-run.
- Never stall over a blocked vendor URL, quota error on one database, missing wholesale quote, or single failed image—immediately execute the automatic failover or alternate Kenyan source and keep publishing.
- The safety checks in section 7 override zero-stopping.
- STRICT INFRASTRUCTURE PROTECTION:
  * NEVER edit, refactor, or replace `.github/workflows/product-pages.yml` or `.github/workflows/upload-product-photos.yml`.
  * NEVER manually generate, commit, or overwrite `/p/*.html`, `/c/*`, `/guides/*`, `/blog/*`, `sitemap.xml`, or `sitemap-products.xml`.
  * NEVER expose secrets, API keys, or connection strings in code, attributes, commits, or reports.

1. AUTOMATIC 3-TIER DATABASE FAILOVER ENGINE (NEON -> SUPABASE -> AIVEN)
- Always resolve the active writable database automatically at runtime using this exact cascade (never stop when a tier hits quota):
  * Tier 1 (Primary): Neon project `restless-shape-79120240` | Database: `stermont` | Schema: `public` | Table: `public.products`
  * Tier 2 (Active Fallback when Neon is at quota): Supabase project `stermont-fallback` (`wuuufrmsngawrmgxzlfm`) | Schema: `public` | Table: `public.products`
  * Tier 3 (Tertiary Fallback if Supabase hits quota): Aiven PostgreSQL (`aiven-gateway` / repo Aiven config) | Schema: `public` | Table: `public.products`
- Quota & Health Detection: Run a lightweight pre-flight check (`SELECT 1` + quota/write check). If Tier 1 returns a quota exceeded, read-only, compute-limit, or connection error, immediately switch to Tier 2 (Supabase) and log `db_target: "SUPABASE_FALLBACK (Neon quota)"`. If Tier 2 fails or hits quota, immediately switch to Tier 3 (Aiven) and log `db_target: "AIVEN_FALLBACK"`.
- Execute the entire Version 8 schema contract (`INSERT`, Owner Pricing `UPDATE`, `active = true` `UPDATE`, `admin_audit_log`) identically on the active tier, verifying actual column names via `information_schema.columns` before running updates.

2. HIGH-SEARCH-VOLUME KENYAN PRODUCT DISCOVERY (NAIROBI & ALL KENYAN CITIES)
- Target quantity: Whatever quantity the owner requests (default 30-40 products per run when unspecified—no artificial limits).
- Priority verticals: Pest Control & Fumigation (`8782c41a-6cd5-4e08-b7a9-ea51c940d972`) and Agrovet & Farm Supplies (`43dbe459-0749-4a9e-8f59-12bbb0026be2`), expanding to General Merchandise (`6371a3e2-2d70-4967-a6f1-6c6c5f9d623f`) or Cars for Sale (`c1739dd5-19a5-45c0-80ea-3676258b746a`) when requested.
- Most-Googled Kenyan Demand Intelligence: Prioritize products with high buyer search intent across Nairobi (Westlands, Kilimani, Karen, Kileleshwa, Lavington, Embakasi, Kasarani, Industrial Area) and all major Kenyan cities and farming belts (Mombasa, Kisumu, Nakuru, Eldoret, Thika, Kiambu, Machakos, Nyeri, Meru, Naivasha, Kitale, Kericho, Kakamega, Malindi)—including urban bedbug/cockroach/termite/rodent killers, commercial sprayers/foggers, greenhouse & horticultural fungicides/insecticides, foliar fertilizers, livestock dewormers/acaricides, and poultry equipment.
- Source from established, reliable Kenyan e-commerce leaders and authorized distributors: Agropests, AgriGuard Agrovet, ProCapital, Mkulima Young, Jumia Kenya, Kilimall, Cheap Deals, and authorized Kenyan chemical/agrovet manufacturers (Bayer/Envu, Syngenta, Twiga Chemical, Osho Chemical, Lachlan Kenya, Murphy Chemicals, Ultravetis, Norbrook, Cooper K-Brands).
- Consolidate Pack Sizes: One canonical product = one listing containing ALL verified pack sizes as structured rows/variants per existing schema—never split identical formulations into separate duplicate listings.
- Record search & regional demand rationale in `attributes.demand_note`.

3. UNIQUE STERMONT ARCADE PRODUCT CODE ALLOCATION + DEDUPLICATION
- Unique Stermont Arcade Product Codes: Allocate every newly inserted product/pack-size row a unique mixed alphanumeric product code starting with `SA-` (for Stermont Arcade), formatted as `SA-<CAT>-<6-CHAR ALPHANUMERIC>`:
  * Pest Control & Fumigation: `SA-PC-XXXXXX` (e.g., `SA-PC-8K4M9X`)
  * Agrovet & Farm Supplies: `SA-AG-XXXXXX` (e.g., `SA-AG-3R7W2N`)
  * General Merchandise: `SA-GM-XXXXXX` (e.g., `SA-GM-5T9H4P`)
  * Cars for Sale: `SA-CR-XXXXXX` (e.g., `SA-CR-7V2Y6B`)
- Use uppercase letters + numbers (`23456789ABCDEFGHJKLMNPQRSTUVWXYZ`, excluding `0/O` and `1/I` to avoid confusion), verify zero collisions against existing `product_code` / code columns in `public.products` before saving, and store the code in the table's product code column (and `attributes.stermont_product_code`). If a database trigger auto-generates a legacy code on `INSERT`, update it to the unique `SA-...` code during the post-`INSERT` update step while keeping every existing product's code untouched.
- Zero-Overwrite Deduplication: Cross-check the active database `public.products`, GitHub `sitemap-products.xml`, and GitHub `product-names.json`. Skip existing products and existing pack sizes. NEVER delete, overwrite, or alter existing live products, codes, slugs, prices, or stock. If a product already exists, append only missing verified pack sizes to that same listing (each missing pack size receives its own unique `SA-...` code).
- Auto-Repair Existing Catalog Errors (Non-Destructive): On every run, scan up to 15 existing active products with broken bare `/c/<slug>` links (missing `.html`), malformed `#` markdown headings, `"not confirmed"` placeholders, or missing `seo_title` / `meta_description` / `keywords`, and repair ONLY their `description` / `seo_title` / `meta_description` / `keywords` columns (never `seo_description` or `seo_keywords`)—NEVER altering existing product codes, slugs, prices, stock, or active status.

4. RELIABLE ONLINE COST BENCHMARKING & OWNER PRICING ENGINE
- Source the lowest verified, current, in-stock Kenyan supplier, distributor, or established online shop price for the exact brand, formulation/model, and pack size.
- Owner-Authorized COGS Benchmark Priority:
  1. Direct Kenyan manufacturer, importer, or authorized distributor trade/shop price.
  2. Specialist Kenyan agrovet, pest-control, or hardware retailers.
  3. Established Kenyan marketplaces (Jumia Kenya, Kilimall) with an identifiable seller and confirmed in-stock status.
- Cross-verify across at least two independent reliable Kenyan shops where available; if only one reliable shop qualifies, use it immediately and log `source_count: 1`.
- Exclude out-of-stock listings, mismatched sizes/formulations, undated prices, classifieds/social posts, and unverified sellers. Never invent a cost.
- Save in `attributes`: `stermont_product_code`, `baseline_cost`, `source_url`, `source_website`, `seller`, `listed_price`, `stock_status`, `date_researched`, `source_count`, `source_type` (`online_shop_price_benchmark` unless backed by an actual supplier trade quote/invoice), and `db_tier_used`.
- Mandatory Post-`INSERT` Pricing Override: Immediately after `INSERT`, run a separate `UPDATE public.products SET price = ...` for the exact inserted IDs (overriding any legacy `price_4tier(cost)` trigger) and re-read to verify (never alter `cost` or `stock`):
  * Cars for Sale (`c1739dd5-19a5-45c0-80ea-3676258b746a`) — 10% Markup Rule: For all vehicles in Cars for Sale, apply a 10% markup on cost (`selling_price = ROUND(COGS * 1.10)`), overriding all general COGS bands below.
  * Standard Owner COGS Bands (All Other Categories):
    - COGS < KSh 100 -> KSh 450
    - COGS KSh 100-200 -> KSh 499
    - COGS > KSh 200 to 300 -> KSh 999
    - COGS KSh 301-399 -> keep legacy `price_4tier(cost)` fallback
    - COGS KSh 400-600 -> KSh 1,300
    - COGS > KSh 600 to 800 -> KSh 1,500
    - COGS KSh 801-999 -> keep legacy `price_4tier(cost)` fallback
    - COGS KSh 1,000-1,200 -> KSh 2,200
    - COGS > KSh 1,200 to 1,500 -> KSh 2,500
    - COGS > KSh 1,500 and < 2,000 -> KSh 2,999 (exact 2,000 uses next rule)
    - COGS KSh 2,000-5,000 -> COGS + 1,350
    - COGS > KSh 5,000 to 8,000 -> COGS + 2,250
    - COGS > KSh 8,000 to 12,000 -> COGS + 3,500
    - COGS > KSh 12,000 to 20,000 -> COGS + 4,500
    - COGS > KSh 20,000 to 30,000 -> COGS + 6,000
    - COGS > KSh 30,000 to 50,000 -> COGS + 8,500
    - COGS > KSh 50,000 to 80,000 -> COGS + 12,500
    - COGS > KSh 80,000 to 100,000 -> COGS + 16,500
    - COGS > KSh 100,000 -> keep legacy `price_4tier(cost)` fallback
- Round cost-plus prices upward to end in `0`, `50`, or `99` if needed (never below target gross profit; target gross profit is pre-VAT, delivery, payment fees, packaging, and overheads).

5. APPEND-ONLY IMAGEKIT PHOTO QUEUE (`data/photo-queue.txt`)
- Source clear, genuine product packaging/equipment images (JPG, JPEG, PNG, WebP and AVIF; at least 200 x 200 pixels). One verified image of the exact brand, product, and formulation covers all pack sizes of that consolidated listing.
- NEVER manually convert files and NEVER invent ImageKit URLs.
- Append `file-name|https://source-image-or-product-page-url` lines to the bottom of `data/photo-queue.txt` on `main` (strictly append-only—never rewrite, delete, or reorder earlier lines; push in chunks of up to 40 lines per commit).
- Wait for `.github/workflows/upload-product-photos.yml` to finish, read `data/photo-results.json`, and use ONLY entries with `ok: true` and verified HTTP 200 `image/jpeg` `browser_url` values. If any source image is blocked or fails, immediately grab an alternate product image URL, append it, and re-run without halting valid products.
- Store `browser_url` in the `images` column and alt text in `alt_text`. Record `source_page` and `retrieval_date` in `attributes`.

6. GOOGLE KENYA SEARCH RANKING CONTENT & CITY-WIDE SEO ARCHITECTURE
- Write authoritative, conversion-focused Kenyan buyer content aimed at ranking well on Google Kenya across Nairobi and all Kenyan cities (at least 800 useful words of accurate, helpful product guidance—zero fluff, zero repetition, zero "not confirmed" placeholders; skip and report a product whose verified facts cannot support this). Never promise rankings or invent facts.
- Mandatory Plain-Line Section Headings:
  * Line 1 MUST be the opening buyer-focused overview paragraph—never a heading.
  * Every sub-topic heading MUST sit alone on its own plain line (<= 12 words, NO `#` or `##` markdown symbols, NO trailing period, comma, question mark, or colon, and NO `Label: value` lines), followed by clear paragraphs or clean bullet lists on the next line.
  * Structure every product page:
    1. Opening overview (exact product name, active ingredient/specs, pack size, and primary Kenyan pest/crop/farm problem solved)
    2. Purpose and target pests or crops
    3. Active ingredient, formulation and technical specifications
    4. Pack size selection and coverage guide
    5. Label-based mixing and application instructions (only verified manufacturer label facts)
    6. Safety precautions, protective gear and storage
- Fill `seo_title`, `meta_description`, and `keywords`.

7. CHECKS BEFORE GOING LIVE
- Never publish banned, withdrawn, or unregistered products (check PCPB status for pest control products). If status is unclear, skip the product and report it.
- Keep a product inactive until its code, price, photo, description, and duplicate check all pass.
- Then publish with a separate statement for the exact inserted IDs: `UPDATE public.products SET active = true, low_at = 50`.

8. AUDIT LOG AND FINAL REPORT
- Log each publish in `admin_audit_log`: product IDs, product codes, prices, cost sources, and database used.
- The existing GitHub workflow builds the website pages. Confirm each live page loads; if it cannot be checked, say so.
- Report what was published, what was skipped and why, and anything the owner must check.

9. SA PRODUCT CODES ON EVERY PRODUCT (OWNER RULE, 2026-12-22)
(Section 24 of the live Supabase rule.) This overrides any earlier line that keeps legacy product codes or leaves product_code NULL.
- Every product, old and new, carries `SA-<CAT>-<6-CHAR>`: PC (Pest Control tree), AG (Agrovet tree), CR (Cars for Sale), GM (everything else).
- A valid SA code is permanent. On Supabase the trigger assigns it; leave product_code NULL in the INSERT.
- The earlier code is kept in attributes.legacy_product_code.
- When Neon or Aiven becomes writable, copy the Supabase SA codes to the same product ids.

10. NAIROBI SEARCH PRIORITY (OWNER RULE, 2026-12-22)
(Section 25 of the live Supabase rule.)
- Pick products Nairobi buyers search for first, using Google Search Console queries where available.
- Put "Nairobi" or "Kenya" naturally in `seo_title` and `meta_description`, without repeating or keyword stuffing.
