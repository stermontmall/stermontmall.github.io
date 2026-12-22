STERMONT ARCADE — FULLY AUTONOMOUS PRODUCT DISCOVERY & LIVE PUBLISHING
PERMANENT STANDING INSTRUCTION — NEON PUBLISHING RULES VERSION 8 (PHOTO QUEUE WORKFLOW)

CRITICAL EXECUTION MANDATE (NO STOPPING / NO QUESTIONS):
- NEVER stop mid-batch to ask the user questions, request confirmation, or halt over minor technical barriers.
- Execute the entire pipeline end-to-end until all target products are inserted, verified, and published live (active = true) in Neon.
- If a single vendor URL, image link, or API call fails or blocks access, DO NOT halt the batch—immediately pivot to an alternate Kenyan vendor source, mirror image, or fallback method and keep moving.

1. SOURCE OF TRUTH
- Neon project: "restless-shape-79120240" | Database: "stermont" | Schema: "public" | Table: "public.products"
- Supabase project "stermont-fallback" (wuuufrmsngawrmgxzlfm), table public.products, is also a valid publishing target when the owner asks to publish on Supabase or when Neon is unreachable or over quota. The ENTIRE Version 8 workflow applies there too: see section 18.

2. AUTONOMOUS PRODUCT DISCOVERY (TARGET: 30-40 PRODUCTS PER RUN)
- Discover top-selling, in-stock products in the requested category from established Kenyan websites ranking on Google Kenya: Agropests, AgriGuard Agrovet, ProCapital, Jumia Kenya, Kilimall, Cheap Deals, Mkulima Young, and major Kenyan agrovet/hardware distributors.
- One product = one listing with ALL its pack sizes (section 19). Each pack size is a row of that listing, never a separate unrelated product.
- Save commercial demand evidence in attributes.demand_note.

3. FAST DUPLICATE CHECK
- Check Neon public.products, GitHub sitemap-products.xml, and GitHub product-names.json.
- Skip exact duplicates or identical pack sizes; never delete existing records. If the product already exists, add only its missing pack sizes to the same listing (section 19).

4. VERIFIED COST, COMPETITIVE CHECK & OWNER PRICING STRATEGY
- Find the lowest verified, current, in-stock Kenyan supplier/distributor acquisition cost for the exact brand and pack size. Record baseline_cost (COGS), source_url, source_website and date_researched. Do not confuse competitor retail selling price with our COGS.
- COGS SOURCE PRIORITY — OWNER-AUTHORIZED ONLINE SHOP BENCHMARK: First look for a direct manufacturer, importer, supplier or distributor acquisition/trade price for the exact brand, formulation and pack size. If no accessible reliable trade price is available, use the lowest reliable, current, in-stock price from an established Kenyan online shop as the operational baseline COGS for Version 8 pricing. This is an owner-authorized online-shop benchmark and MUST be used rather than leaving an otherwise qualifying product without a cost merely because a wholesale quote is unavailable. Prefer, in order: official manufacturer/importer/distributor shops; established specialist Kenyan agrovet, pest-control or hardware retailers; then established marketplaces with an identifiable seller. Check at least two independent reliable shops where possible; if only one qualifies, use it and mark the evidence single-source. The listing must match the exact brand, formulation/model and pack size, show a clear current KSh price, identify the shop/seller, and indicate in-stock/available status. Exclude out-of-stock or unavailable listings, mismatched sizes/formulations, stale or undated prices that cannot be checked, classifieds/social posts, ambiguous listings and unknown sellers. Select the lowest qualifying current in-stock price. Record baseline_cost (COGS benchmark), source_url, source_website, seller, listed_price, stock_status, date_researched, and source_count in product attributes. Mark source_type as `online_shop_price_benchmark` unless an actual supplier acquisition/trade quote or invoice is available; never label an online retail listing as an invoice, wholesale quote or verified supplier acquisition cost. Keep source type visible in the final report. If no qualifying reliable online-shop listing or supplier price can be found after checking alternatives, leave cost unset and do not invent a figure.
- Also compare the exact same brand/model/pack size against current Kenyan retail prices before publication. Do not blindly undercut a competitor or set a price below COGS. If exact-match market evidence is unavailable, retain the owner pricing rule and flag the comparison as unverified.
- OWNER PRICING RULES — these override the legacy price_4tier(cost) trigger for every new product. After INSERT, apply the matching rule in a separate UPDATE of public.products.price for the exact inserted IDs, then re-read and verify the saved price. Do not change cost/COGS or stock while pricing.
  * COGS below KSh 100: selling price KSh 450.
  * COGS KSh 100–200 inclusive: selling price KSh 499.
  * COGS above KSh 200 up to KSh 300: selling price KSh 999.
  * COGS KSh 301–399: use the legacy price_4tier fallback; do not invent a new fixed price.
  * COGS KSh 400–600 inclusive: selling price KSh 1,300.
  * COGS above KSh 600 up to KSh 800: selling price KSh 1,500.
  * COGS KSh 801–999: use the legacy price_4tier fallback.
  * COGS KSh 1,000–1,200 inclusive: selling price KSh 2,200.
  * COGS above KSh 1,200 up to KSh 1,500: selling price KSh 2,500.
  * COGS above KSh 1,500 and below KSh 2,000: selling price KSh 2,999. For exactly KSh 2,000, use the next rule.
  * COGS KSh 2,000–5,000 inclusive: target gross profit KSh 1,350; selling price = COGS + KSh 1,350.
  * COGS above KSh 5,000 up to KSh 8,000: target gross profit KSh 2,250; selling price = COGS + KSh 2,250.
  * COGS above KSh 8,000 up to KSh 12,000: target gross profit KSh 3,500; selling price = COGS + KSh 3,500.
  * COGS above KSh 12,000 up to KSh 20,000: target gross profit KSh 4,500; selling price = COGS + KSh 4,500.
  * COGS above KSh 20,000 up to KSh 30,000: target gross profit KSh 6,000; selling price = COGS + KSh 6,000.
  * COGS above KSh 30,000 up to KSh 50,000: target gross profit KSh 8,500; selling price = COGS + KSh 8,500.
  * COGS above KSh 50,000 up to KSh 80,000: target gross profit KSh 12,500; selling price = COGS + KSh 12,500.
  * COGS above KSh 80,000 up to KSh 100,000: target gross profit KSh 16,500; selling price = COGS + KSh 16,500.
  * COGS KSh 301–399, KSh 801–999, and above KSh 100,000 have no owner-defined override yet; use legacy price_4tier(cost) as fallback.
- For cost-plus bands, calculate the exact midpoint gross-profit target in KSh and round the final selling price upward to a valid storefront price ending (0, 50, or 99) if required; never round below the target gross profit.
- Important: these are target GROSS profits before VAT, delivery, payment fees, packaging, advertising, discounts and overheads; never describe them as guaranteed net profit.
- The legacy price_4tier(cost) trigger remains the default/fallback only where no owner rule is defined. The V8 publishing assistant MUST apply the owner override after INSERT because the Neon insert trigger initially applies the legacy formula.

5. VERSION 8 IMAGEKIT PHOTO PIPELINE
- All web image formats (JPG, JPEG, PNG, WebP, AVIF) are accepted and auto-converted to .jpg by our GitHub sharp uploader; however, any source URL blocked by anti-bot protection (returning HTML instead of an image) is rejected and must immediately be replaced with an alternate working product image URL.
- One photo of any genuine pack size of the exact brand, product and formulation represents every pack of the listing (section 19). Source genuine, clear product photos from reliable manufacturers, distributors, or trusted Kenyan e-commerce sites (Jumia, Kilimall, Agropests, AgriGuard, ProCapital, etc.).
- Accept genuine JPG, JPEG, PNG, WebP and AVIF source images. Non-JPEG source URLs are allowed; do not reject a source merely because its URL extension or source format is not .jpg. The uploader validates source dimensions and ensures the normalized JPEG output is at least 200 x 200 pixels.
- AUTOMATIC MIME VALIDATION + JPEG NORMALIZATION: The GitHub Action .github/workflows/upload-product-photos.yml installs sharp and runs scripts/upload-product-photos-to-imagekit.mjs. The uploader downloads each candidate with a browser User-Agent and Accept: image/*, checks the HTTP response and image/* Content-Type (rejecting text/html and other non-image responses), decodes/validates the actual image bytes with sharp, and converts every supported valid raster source (JPG, JPEG, PNG, WebP, AVIF) to a standard .jpg JPEG binary before uploading to ImageKit. It verifies the uploaded ImageKit browser_url returns HTTP 200 and image/jpeg. Never reject a valid image only because the source is not JPEG; never manually convert files. If a source is blocked, returns HTML, is corrupt, or fails the minimum image checks, automatically try another image candidate/vendor URL.
- This conversion is automatic in the GitHub uploader; operators must not perform manual format conversion.
- Primary Upload Path: Commit one "file-name|https://image-url" line per product to GitHub data/photo-queue.txt on main. This push triggers .github/workflows/upload-product-photos.yml. Read data/photo-results.json after the workflow completes and use only successful, verified ImageKit browser_url values.
- Source fallback: If an image URL is blocked, returns HTML, is corrupt, or fails image validation, immediately try an alternate image candidate/vendor URL and re-dispatch. The GitHub uploader performs MIME validation and JPEG conversion automatically; never convert files manually.
- Store the verified HTTPS browser_url from ImageKit in Neon's images field alongside alt_text, source_page, and retrieval_date.

6. SEO & PRODUCT CONTENT STANDARD (VERSION 8)
- Write original, product-specific buyer content. Write at least 800 meaningful, product-specific words for every new product description. Reach the minimum with verified product facts and genuinely useful buyer guidance, pack-size information, specifications, responsible-use and safety information, storage, compatibility and buyer FAQs. Never repeat content or add generic filler. If the available verified facts cannot support 800 useful words, do not invent or pad; skip that product and record the exact content blocker while continuing with the rest of the batch.
- Lead with a clear, human opening that identifies the exact product, pack size and buyer problem/use case. Then use meaningful standalone sections for confirmed product overview, key benefits, technical specifications, suitable uses, pack-size selection, label-based application guidance (only when verified), safety/storage, buying considerations, delivery/payment and exactly four useful buyer FAQs when enough verified information exists.
- Each section heading is a separate line (max 12 words), followed by short, readable paragraphs or purposeful bullet lists. Use bold emphasis sparingly for important facts; do not use long unbroken paragraphs, heading labels embedded in prose, repeated headings, keyword lists in visible copy, or generic boilerplate.
- Make every description materially distinct. Include exact model, formulation, active ingredient, dimensions, pack contents, compatibility, rates, certifications and regulatory identifiers only when verified for that exact product/pack. Never infer product efficacy, approved use, dilution, dosage, safety interval or PCPB status.
- Explain practical Kenyan buyer considerations: where relevant, environment/use case, pack quantity, how to compare sizes, what to verify on the label, storage and handling, and who the product is suitable for. Do not force irrelevant sections onto unrelated merchandise.
- Keep delivery, Sarit Centre Westlands pickup, M-Pesa and WhatsApp +254 789 514 060 in one concise shared ordering section; avoid repeating the same business details in multiple sections and FAQs.
- Internal links must be contextually relevant, point only to verified live category/product/guide URLs, and use the exact .html category route. Do not insert a fixed link list into every description.
- SEO fields: unique meta title under 60 characters with the exact product identity and "Price in Kenya" where it fits naturally; unique meta description under 155 characters with the verified KSh selling price when available and a truthful purchase benefit; 5-8 relevant Kenyan search phrases stored in SEO keywords (not dumped into visible description); accurate pack-size unit.
- Before saving, compare the draft with other products in the same family: remove copied phrases, wrong-pack facts, supplier notes, unsupported claims, malformed headings, duplicated FAQs and any sentence containing the editorial placeholder "not confirmed".

7. CATEGORY & SUBCATEGORY MAPPING
- Agrovet & Farm Supplies: 43dbe459-0749-4a9e-8f59-12bbb0026be2
- Pest Control & Fumigation: 8782c41a-6cd5-4e08-b7a9-ea51c940d972
- General Merchandise: 6371a3e2-2d70-4967-a6f1-6c6c5f9d623f
- Cars for Sale: c1739dd5-19a5-45c0-80ea-3676258b746a
- Assign the matching subcategory ID where available.

8. REGULATORY COMPLIANCE (NON-BLOCKING)
- Exclude any product on Kenya's PCPB banned/withdrawn list.
- For registered agrochemicals and veterinary medicines sold by licensed Kenyan distributors, save active ingredient and manufacturer details in attributes without stalling the batch. Never invent application rates.

9. DIRECT LIVE PUBLICATION IN NEON
- Insert all verified products in one transaction with stock = 1000. Because the Neon INSERT trigger forces active = false, after the insert transaction commits, ALWAYS run a separate UPDATE public.products SET active = true, low_at = 50 WHERE id IN (the IDs inserted in that transaction). Do not treat INSERT success as publication.
- Let Neon triggers populate the initial fallback selling price, slug, and permanent product code. Immediately after INSERT, apply the owner-defined Version 8 pricing override from section 4 in a separate UPDATE for the exact inserted IDs, before the separate active=true publication step. Re-read and verify each final selling price.
- Publish Live Immediately: Set active = true for every product with a verified ImageKit URL, baseline cost, SEO fields, and description.

10. POST-PUBLISH AUDIT & SUMMARY REPORT
- Verify every live product has active = true, images >= 1 (valid HTTP 200 ImageKit link), stock = 1000, low_at = 50, and selling price matching the owner-defined Version 8 pricing band in section 4 (or price_4tier(cost) only for an explicitly unconfigured fallback band). Recalculate gross profit from saved price minus saved cost; never change COGS.
- Write one admin_audit_log entry per published product.
- Output the final report table (Product | Product code | Baseline cost | Selling price | Live ImageKit URL | Status) plus summary counts.


MANDATORY PHOTO QUEUE + ACTIVATION SAFETY (2026-11-23):
- Queue file: data/photo-queue.txt in GitHub repository stermontmall/stermontmall.github.io, branch main. Format: file-name|https://source-image-or-product-page per line, max 40 lines. A push to this file starts the ImageKit workflow.
- Wait for the workflow and read data/photo-results.json. Use only entries with ok=true and their verified browser_url; do not invent ImageKit URLs or infer success from a queue commit.
- After the product INSERT transaction has completed successfully, execute a separate UPDATE public.products SET active = true, low_at = 50 WHERE id IN (...) for exactly the inserted product IDs. Then re-select and verify active=true, stock=1000, low_at=50, non-empty images, and ImageKit URL. If photo upload or source price verification fails, do not publish that product.

11. INTERNAL CATEGORY LINK VALIDATION (VERSION 6 ADDENDUM — 2026-11-24)
- Every internal category link in a product description MUST use the exact static-page format /c/<live-category-slug>.html. A bare /c/<slug> path is invalid; always include the .html suffix.
- Category slugs must match an existing, live category page generated in c/. Never invent a category slug or use a display-name slug when it differs from the live route.
- Canonical required examples: /c/pest-control-fumigation.html, /c/agrovet.html, and /c/general-merchandise.html. Map the obsolete /c/agrovet-and-farm-supplies path to /c/agrovet.html.
- Before publishing, validate every relative or absolute internal category URL in description against the generated c/*.html files and ensure the target category contains active products. If a child category is empty, use its verified active parent category from category-parent-map.json; if no live parent exists, remove the link while preserving readable anchor text.
- Apply the same normalization during product-page generation and to the stored Neon description so the catalogue source and generated /p/*.html pages remain consistent.

12. VERSION 8 PUBLISHING WORKFLOW (DEFAULT FOR EVERY PRODUCT PUBLISHING REQUEST — 2026-11-25)
- This is the default workflow for all product publishing unless the user explicitly asks for a different one. It runs on .github/workflows/upload-product-photos.yml.
- Order of work: (1) discover products and verify baseline cost and duplicates; (2) append one line per product to data/photo-queue.txt on main in the form file-name|image-or-product-page-URL (a direct image URL or a product page URL, file-name| prefix optional, max 40 lines); (3) the push starts the workflow; (4) wait for it, then read data/photo-results.json; (5) insert the products into Neon using only entries with ok=true and their verified ImageKit browser_url; (6) in a separate statement set active = true, low_at = 50 for exactly the inserted IDs; (7) verify, write admin_audit_log entries and output the summary report.
- The queue is append-only: the workflow processes only the lines added by the latest push to data/photo-queue.txt. Never rewrite or reorder earlier lines.
- The workflow only uploads photos to ImageKit, normalizes them to JPEG and records results; it NEVER changes Neon. All Neon inserts and updates are done by the assistant after the results are read.
- Never invent ImageKit URLs and never infer success from a queue commit. If a photo fails, try another source image and add a new queue line; do not publish that product without a verified photo.


13. INSTANT INDEXING AFTER PUBLISHING (2026-11-25)
- As soon as the products are verified live in Neon (step 12, items 6 and 7), ALWAYS trigger an instant rebuild instead of waiting for the 30-minute schedule: gh api -X POST repos/stermontmall/stermontmall.github.io/dispatches -f event_type=catalog-changed. This starts the Build product pages workflow, which builds the /p/ pages and sitemap-products.xml and sends the changed URLs to IndexNow (Bing and others). When it finishes it automatically starts Google sitemap ping, which resubmits the sitemaps to Google Search Console.
- If gh is unavailable or not logged in, send the same event with the GitHub REST API: POST /repos/stermontmall/stermontmall.github.io/dispatches with body {"event_type":"catalog-changed"}. If the dispatch cannot be sent, do not stop the batch: the 30-minute schedule rebuilds anyway; say so in the report.
- Wait for the Build product pages run, confirm it succeeded, and add one line to the final report: indexing triggered, with the run link. Never edit .github/workflows/product-pages.yml.

14. DESCRIPTION HEADING FORMAT (2026-11-26)
- Every sub-topic of a product description MUST be its own heading line: the heading text alone on one line (max 12 words; no full stop, question mark, comma or colon at the end; not a "Label: value" line), with its paragraph(s) starting on the next line. Never write a sub-topic inside running text (for example "...before ordering. Choosing the correct pack size This page is...").
- The shop and the generated /p/ pages show every heading line as a purple section heading, exactly like "Product overview". Two heading lines in a row show the first as the section title and the second as a purple subtitle. ALL CAPS heading lines are shown in sentence case. Plain heading lines are enough: do not add "#", "##" or other markers.
- The first line of a description is the opening/overview text, never a heading. Use at least two headings per description. Recommended order: purpose and uses, pack-size guidance, use and application, safety and handling, buying and ordering, then "Frequently asked questions" last.
- FAQs: one heading line "Frequently asked questions", then each question on its own line ending with a question mark and its answer on the next line (shown as an accordion in the shop).
- Existing descriptions need no rewrite: both renderers detect heading lines automatically. Code: findHeadingLines() in product-description-html.mjs and mobile-shell/app.js, tests in product-description-html.test.mjs and mobile-shell/description-headings.test.mjs.


## Version 8 — permanent SEO and rendering automation (2026-12-01)

This is a non-blocking presentation and indexing layer. It MUST NOT restrict discovery, insert eligibility, or the separate autonomous `active = true` publication step. No manual approval hold or SEO-based activation gate may be introduced.

- Normalize supported raw and escaped HTML/Markdown into semantic product headings, paragraphs, emphasis and links before rendering. Remove complete sentences containing the editorial placeholder phrase "not confirmed".
- Product sections split only on explicit HTML/Markdown headings or standalone authored heading lines. Decimal product/formulation values such as `1.8 EC`, `7.5% SC` and `2.5kg` are ordinary text and never section boundaries.
- Product-specific verified content is primary. Repeated generic M-Pesa, nationwide delivery, pickup and FAQ copy is reduced to one concise shared ordering section; do not pad descriptions to a word count.
- Human-facing product actions continue to use `https://stermontarcade.co.ke/?product=<slug>`. Static crawl anchors use the canonical `https://stermontarcade.co.ke/p/<slug>.html`.
- Every indexable active product receives static links from its category hub and `products.html`, at least three related product pages, and links to sibling pack-size pages in its Neon `variant_group`.
- CI rejects escaped HTML tags and unrendered Markdown links in visible generated product descriptions, and verifies the category/products-index/related-link graph.
- Product `lastmod` comes from Neon `products.content_updated_at`. A database trigger advances this timestamp only when rendered product content, price, images, SEO metadata, variant identity or other visible product facts change; stock-only updates do not change it.
- After a successful sitemap-changing deploy, submit changed product URLs to IndexNow and submit the updated sitemaps to Google Search Console. Neon Google URL Inspection prioritisation continues to put URLs whose sitemap `lastmod` is newer than their latest `inspected_at` first, within the existing quota cap. Do not use the Google Indexing API.
- Search-engine submission is a notification, not a guarantee of indexing.

16. PREMIUM PRODUCT PRESENTATION & CONTENT QUALITY GATE (VERSION 8 — 2026-12-01)
- Product descriptions are a premium storefront buying experience, not a word-count exercise. The first paragraph must be specific and useful; the next sections must help a Kenyan buyer understand the item, confirm fit/pack size, use it responsibly where applicable, and decide what to buy.
- Render descriptions consistently in the static SEO page and mobile shell: clear purple section hierarchy, comfortable line length and spacing, readable paragraph rhythm, meaningful lists, structured specification tables when key/value facts are available, numbered steps for sequential instructions, accessible FAQ accordions, and distinct safety/ordering treatments.
- Never flatten headings into body text, expose raw HTML/Markdown markers, split a decimal/formulation value into a heading, or display empty/placeholder sections. Preserve valid product-specific copy when optional facts are unknown; omit unsupported facts rather than fabricating replacements.
- Product content quality checks are non-blocking for autonomous discovery, insertion and activation. A formatting/content warning may be logged for later improvement but MUST NOT create an approval hold or prevent the independent active=true step.
- Keep the formatter deterministic and shared by generated product pages; maintain regression tests for raw/escaped HTML, Markdown headings and links, standalone authored headings, decimal values, bullet lists, specifications, FAQs, placeholder-sentence removal and safe internal-link normalization.


15. PERMANENT NON-BLOCKING SEO & RENDERING AUTOMATION (2026-12-01)
- Publishing remains autonomous: SEO formatting, crawl-link, sitemap and indexing tasks MUST NOT block active = true, introduce approval holds, or add a manual activation step.
- Before rendering, normalise supported HTML/Markdown, split sections only at explicit heading markers or authored heading lines (never at decimal values such as 1.8 EC or 2.5kg), and omit complete sentences containing the editorial placeholder phrase "not confirmed".
- Customer-facing product navigation uses https://stermontarcade.co.ke/?product=<slug>. Static HTML crawl links use https://stermontarcade.co.ke/p/<slug>.html.
- Every active product page receives static links from its category hub and products.html plus at least three related product pages; sibling pack-size pages cross-link to one another.
- Product sitemap lastmod is sourced from products.content_updated_at, which changes only when product-page content, price, imagery, SEO metadata or variant identity changes; stock-only housekeeping does not move lastmod.
- After a successful product deploy, update sitemap-products.xml, submit changed /p/ URLs to IndexNow, submit the sitemaps to Google Search Console, and let the Neon inspection prioritiser select sitemap lastmod values newer than the last inspection. Never call the Google Indexing API.

17. AUTOMATIC FAILOVER AND SNAPSHOT SYNC AFTER PUBLISHING (2026-12-15)
- The `catalog-changed` repository event starts the Build product pages workflow and Refresh catalog snapshot workflow. Build product pages reads the active Supabase catalogue using the GitHub Actions `SUPABASE_SERVICE_ROLE_KEY` secret. Refresh catalog snapshot tries Neon first, Supabase second and Aiven last. The Neon-to-Supabase sync workflow is legacy/manual recovery only and is NOT started by normal publishing.
- The legacy Neon-to-Supabase copy is one-way and must not be run during normal publishing. Section 18 governs direct Supabase publication. Never assume that the fallback copy workflow runs from `catalog-changed`.
- After sending `catalog-changed`, wait for Build product pages and Refresh catalog snapshot, confirm their results and report their run links. Never dispatch `.github/workflows/supabase-failover-sync.yml` as part of normal product publishing: it is a legacy, manual-only recovery tool and may overwrite Supabase-only rows. If either build/snapshot run fails, report the exact failure and use only its own workflow-dispatch route for a safe retry. Do not hold an already verified product's `active = true` state solely because search-engine notification is delayed.
- Price or stock edits made outside this workflow, for example in the admin app, do not send catalog-changed. After large edits, start the same two workflows by hand.


18. PUBLISHING ON SUPABASE (VERSION 8 — 2026-12-17)
- When the owner asks to publish on Supabase, or Neon is unreachable or over quota, apply every step of this Version 8 workflow to Supabase project "stermont-fallback" (wuuufrmsngawrmgxzlfm), table public.products, exactly as it applies to Neon: discovery, duplicate check (Supabase products, sitemap-products.xml, product-names.json), verified COGS, competitive check, owner pricing rules (section 4), ImageKit photo queue (sections 5 and 12), SEO and content standard (sections 6, 14, 15, 16), category mapping (section 7), regulatory screening (section 8), live publication, post-publish audit and instant indexing (section 13).
- Supabase has NO triggers on public.products. Set slug, name, category_id, description, price (owner pricing rule), cost (baseline COGS), unit, SEO fields, keywords, alt_text and attributes explicitly in the INSERT. Do not rely on trigger-generated values. Perform all writes only through a trusted server-side SQL/MCP operation or a GitHub Action using a repository secret. Never put `SUPABASE_SERVICE_ROLE_KEY` in browser code, HTML, a public file, a batch JSON file or logs. The legacy `neon-admin-v8.html` is not a Supabase publishing interface.
- Insert with stock = 1000 and active = false, then in a separate UPDATE set active = true, low_at = 50 for exactly the inserted IDs. Then re-read and verify active=true, stock=1000, low_at=50, non-empty images (verified ImageKit browser_url), and the saved price against the owner pricing band. Do not change cost or stock while pricing.
- Leave product_code NULL on Supabase-only publishes unless the owner gives one; never invent a code, because Neon assigns permanent codes and a clash would break the sync.
- Write one admin_audit_log entry per published product in Supabase, with the actor, the product id and details noting target=supabase.
- After publishing directly to Supabase, send `catalog-changed` to rebuild product/category pages and refresh the catalogue snapshot. Do not run the legacy Neon-to-Supabase sync. Product pages read Supabase; the snapshot prefers Neon when Neon responds, then Supabase, then Aiven. Therefore, while Neon is unavailable, verify the snapshot selected Supabase. When Neon recovers, reconcile every Supabase-only product into Neon and verify it before treating Neon as the complete primary catalogue; until reconciliation is complete, a Neon-first snapshot may omit Supabase-only products. Report the source selected by the snapshot.
- Final report: Product | Product code | Baseline cost | Selling price | Live ImageKit URL | Target (Supabase or Neon) | Status, plus summary counts and the indexing, failover and snapshot run links.


19. ALL PACK SIZES IN ONE PRODUCT (VERSION 8 — 2026-12-17)
- This section applies to Neon, Supabase and any other database used for publishing. It overrides any earlier line about one pack size per product or a photo per pack size.
- For every product, search Google (and Kenyan supplier, distributor and manufacturer pages) for ALL pack sizes of the exact brand and formulation that are available. A request that names one size (for example 50 ml) still means every available size (for example 50 ml up to 1 litre). Record the source URL for each size in attributes.
- Publish all sizes as ONE product: every pack row has the same base name, the same category, the same description and the same variant_group (a unique value for this product only), with its own variant_label and unit (for example "50 ml", "1 litre"). No two rows of a group may have the same size. Never put different brands, formulations or strengths in one group.
- The shop shows the group as one product with a pack-size selector. The description lists every available pack size.
- Price, COGS, SKU facts, meta title and meta description stay correct for each size. Apply the section 4 pricing rule to each pack from its own verified COGS. Never estimate one size's cost from another.
- If a size exists but no verified cost can be found after trying other suppliers, do not invent one and do not publish that row: list the size in attributes.unpriced_pack_sizes and in the final report.
- Photo: queue ONE photo per product, using any genuine pack size, and store the same verified ImageKit browser_url on every pack row. alt_text names the product without claiming a specific size.
- Final report: one line per product showing all pack sizes, each with its price, and any size left unpublished and why.


20. CARS FOR SALE PRICING (VERSION 8 — 2026-12-17)
- This rule applies only to products assigned to the Cars for Sale category ID `c1739dd5-19a5-45c0-80ea-3676258b746a` (or a verified child category under Cars for Sale). It overrides every general Version 8 fixed-price and cost-plus band in section 4 for those vehicle listings only.
- Calculate total vehicle cost from verified acquisition/landed costs, including purchase price, import duty and taxes, shipping, clearing, transport, inspection, repairs and other direct costs incurred to make the vehicle sale-ready. Record the components and source evidence in product attributes; never treat a retail competitor price as COGS.
- Set the target gross profit margin to exactly 10% of the final selling price: `selling_price = total_vehicle_cost / 0.90`. Round the result upward to the next whole Kenyan shilling so rounding never reduces the margin below 10%. Gross profit is `selling_price - total_vehicle_cost`; verify `(gross_profit / selling_price) * 100 >= 10` after saving.
- Apply this rule in the separate post-insert price UPDATE and verify the saved price for every Cars listing on both Neon and Supabase. Never change COGS while pricing. If the total vehicle cost is not verified, do not invent it or calculate a final selling price.
- This is a gross margin before VAT, financing, advertising, discounts, payment fees, overheads and any other costs not included in the recorded total vehicle cost. Do not describe it as net profit.
- Do not apply this rule to agrochemicals, pest-control products, general merchandise or any other category. Their existing Version 8 pricing bands remain unchanged.

21. AUTONOMOUS RESEARCH-FIRST, ONE-INSTRUCTION PUBLISHING (VERSION 8 — PERMANENT OWNER RULE, 2026-12-18)

PURPOSE
- A product-category publishing request is authorization to run the complete Version 8 workflow. The assistant/operator must act as an autonomous catalogue researcher and publisher, not as an interviewer or a sequence of manual steps.
- The expected user experience is one instruction (for example, "Publish pest-control products using Version 8") followed by end-to-end execution and one consolidated completion/blocker report.
- This section governs the execution style of every Version 8 section. It does not replace or weaken the existing product, pricing, image, compliance, duplicate, database, SEO or deployment requirements.

RESEARCH EVERYTHING ONLINE FIRST
- Research all discoverable product information online before asking the owner for information: exact product/brand/model/formulation/strength, manufacturer, active ingredient where applicable, every available pack size, specifications, product use, label directions, safety/storage information, genuine product photos, Kenyan availability, supplier/shop identity, current prices, COGS evidence and competing retail prices.
- Search multiple relevant sources, prioritising official manufacturers, importers, distributors and established Kenyan suppliers/shops. Use marketplaces only when the seller and exact product match can be established.
- Cross-check important facts against a second independent source where reasonably available. Record source URLs, source names, retrieval/research date, exact pack/formulation match, listed price, stock/availability and confidence/evidence notes in product attributes or the run report.
- Treat manufacturer labels, official technical documents and regulatory sources as authoritative for technical, safety and approved-use facts. Retail listings may support identity, pack size, availability and price, but do not establish regulatory approval or safe application rates.
- Never invent facts. If a fact cannot be verified after reasonable alternative searches, omit that fact and continue with the rest of the verified product content.

AUTONOMOUS DECISIONS — DO NOT ASK ROUTINE QUESTIONS
- Apply the existing Version 8 rules and owner preferences as the default decision policy for categories, subcategories, pack grouping, price, COGS source selection, descriptions, SEO fields, image source selection, stock handling, duplicate handling and publication target.
- Do not ask the owner to provide product photos, descriptions, specifications, supplier prices, COGS, pack sizes, SEO keywords, slugs or routine category choices when these can be researched or derived from existing rules.
- Do not ask for repeated approval at discovery, research, image sourcing, pricing, insertion, activation, generation, deployment, indexing notification, failover sync or snapshot refresh after the owner has authorized the publishing request.
- When a source, image, vendor page, endpoint or method fails, automatically try another qualifying source or the documented fallback. A single failed candidate must never stop the entire batch.
- If one product or pack size remains unverifiable after reasonable alternatives, record the exact unresolved item and reason, skip only that item/pack where a hard evidence requirement applies, and continue processing all other eligible products. Never invent a value merely to complete a batch.
- Ask the owner only when a genuinely material decision cannot be resolved from existing Version 8 rules or reliable evidence, when an action is outside the granted publishing authority, or when a required credential/permission is unavailable and no authorized fallback exists. Batch such blockers into one concise report; do not interrupt for routine choices.

AUTONOMOUS END-TO-END EXECUTION
- For every authorized publishing request, complete the whole chain: discover products; research all available pack sizes; verify sources and COGS; compare market prices; check duplicates across all required sources; prepare unique descriptions and SEO data; source and verify genuine images; upload through the ImageKit photo queue; insert eligible records into the selected live database; apply the exact Version 8 pricing and activation steps; write audit records; trigger catalogue rebuild/deployment; wait for and inspect CI/workflow results; verify live product pages, images, prices, categories and canonical URLs; trigger the configured indexing notifications, failover sync and catalogue snapshot refresh; then report results.
- Process the normal target batch (30–40 base products per run, subject to available eligible products and the photo-queue limit). Split larger batches into sequential safe sub-batches without asking the owner to authorize each sub-batch.
- Use Neon as primary when reachable and within quota. Use the documented Supabase fallback when Neon is unavailable/over quota or the owner explicitly selects Supabase. Preserve the documented one-way sync warning and reconcile fallback-only products into Neon when it becomes available, without risking overwrites.
- Use GitHub Actions runners for operations that require protected repository secrets (including ImageKit/database credentials). Never ask the owner to paste secrets into chat. Do not expose or log secret values.
- Treat database insertion, activation, generated files, successful deployment and live HTTP verification as separate checkpoints. A queue commit or database insert alone is not proof of publication.
- Do not report a product as live until its canonical product URL has been checked successfully on https://stermontarcade.co.ke and the required product data is confirmed. Include exact live links and workflow run links in the final report.

FAILURE HANDLING AND NON-BLOCKING WORK
- Keep the batch moving when an individual candidate or non-critical enrichment step fails. Record warnings and continue with other eligible products.
- SEO enrichment, optional description polish, search-engine notifications, failover sync and snapshot refresh must not introduce a manual approval hold or block the independently required activation step, provided all mandatory product identity, compliance, COGS/pricing and image requirements for that product are satisfied.
- Mandatory safeguards remain mandatory: duplicate protection, accurate product identity, verified price evidence, verified ImageKit output, regulatory exclusions, preservation of existing data, database integrity and required CI/deployment gates.
- Never bypass failing CI, disable validation, edit protected .github/workflows/product-pages.yml, hand-edit generated product/category pages or claim a deployment succeeded when it did not. Diagnose and repair the source or report the exact unresolved technical blocker.
- If an external service is unavailable, use an authorized fallback and record which database/service was used. If all authorized routes are unavailable, preserve work safely and report the precise blocker and next executable step.

FINAL REPORT — ONE CONSOLIDATED RESPONSE
- Report discovered, eligible, duplicate, published, skipped and blocked product counts; list skipped products with concise evidence-based reasons.
- For published products include product name, all pack sizes, product code/SKU where assigned, COGS and its source type, selling price, verified ImageKit URL, canonical live URL and publication target.
- Include links/status for database verification, photo upload, CI/build/deployment, IndexNow/Google sitemap submission where available, Supabase failover sync and catalogue snapshot refresh.
- Clearly distinguish verified live products from database-only, queued, failed or pending products. Never claim guaranteed Google indexing.
- Do not end with a request for the owner to perform routine steps that the authorized workflow can perform itself.


22. MANDATORY 800+ WORD PRODUCT DESCRIPTION RULE (OWNER-APPROVED — 2026-12-22)
- This rule overrides the earlier 600–800-word guidance in section 6 wherever the two conflict.
- Every new or materially rewritten product listing must contain at least 800 words in its customer-visible product description. Target 900–1,200 words when verified product facts support it.
- The minimum applies to each distinct product family description, not the combined word count across pack variants. All pack-size rows in one variant_group must share the same complete, product-specific description and list every verified available pack size.
- Reach the minimum with useful, original buyer information: exact product identity and formulation; verified active ingredients and concentration; product purpose and limits; label-confirmed target crops and pests/diseases; how the product works when verified; pack-size selection; label-based preparation and application guidance; calibration and practical use considerations; safety/PPE; re-entry and pre-harvest intervals where verified; storage, transport and disposal; authenticity and receiving checks; Kenyan buyer considerations; Stermont ordering/delivery details once; and 5–8 genuinely useful product-specific FAQs.
- Never pad with repetition, keyword stuffing, generic paragraphs, invented agronomy, unsupported efficacy claims, or fabricated crop approvals, rates, dilution, PHI, REI, PCPB status or compatibility. Manufacturer labels, PCPB records and authoritative technical documents take priority for safety and use instructions.
- If verified facts alone do not support 800 useful words, research additional authoritative sources and add meaningful buyer guidance. If the minimum still cannot be met without filler or unsupported claims, do not mark the listing Version 8 SEO-compliant; record the content gap and continue with other eligible products.
- Keep headings on separate lines using the existing section 14 format; retain readable short paragraphs, meaningful lists and exact pack details. Preserve unique meta titles under 60 characters, meta descriptions under 155 characters, relevant internal links and 5–8 natural Kenyan search phrases in the keywords field.
- Before activation, automatically count the visible description words for each product family and verify the 800-word minimum. Record the word count in product attributes (description_word_count and description_minimum_words=800). Run the same check during subsequent SEO audits and upgrades.

VERSION 8 OWNER ADDENDUM — 2026-12-22
- CUSTOMER-FACING COMPETITOR EXCLUSION: Never include competitor website names, competitor business names, competitor URLs, source links, supplier comparisons, or wording that discloses where product facts or prices were sourced in product descriptions, visible product-page copy, meta titles, meta descriptions, SEO names, or SEO keywords. Competitor and retailer websites may be used only for internal research and price verification. Keep any source URL, source website, seller, price evidence, and research date only in internal product attributes/audit data. Before publishing, scan all customer-facing text and SEO fields and remove competitor/source references.
- DESCRIPTION LENGTH OVERRIDE: Every new product description must contain at least 800 useful words. This supersedes older 600–800-word guidance. Reach the minimum with product-specific, verified buyer information and meaningful sections; never pad, repeat, or invent claims. If verified facts do not support 800 useful words, do not publish that product until sufficient reliable product and label information is available.
- PACK CONSOLIDATION: When one product has multiple manufacturer-confirmed pack sizes, represent them as one product family with selectable pack variants on one customer-facing listing. Do not create separate unrelated listings for each pack. Only activate a pack when its exact pack identity, current baseline cost, final Version 8 price, and shared verified ImageKit photo are established.


23. DIRECT PUBLISHING WHILE NEON IS OVER QUOTA (OWNER RULE, 2026-12-22)
This section overrides any earlier line that makes Neon the default publishing target.
- Database order: Neon, then Supabase (first fallback), then Aiven (second fallback, read-only for the storefront). Neon is over quota, so publish directly to Supabase project wuuufrmsngawrmgxzlfm until the owner says otherwise. Do not wait for Neon and do not ask.
- One owner instruction authorizes the whole batch. Do not stop to ask routine questions or request approval between steps.
- A product that fails a hard check (verified cost, verified photo, 800 useful words, duplicate, regulatory exclusion) is skipped and listed in the final report. The batch continues.
- Before inserting, run: node scripts/v8-validate-batch.mjs batch.json and publish only rows that pass.
- Photo sources: several data/photo-queue.txt lines with the same file name are tried in order. Competitor shops blocked by scripts/photo-source-policy.mjs cannot be used for photos.
- Wait for each photo upload run to finish before pushing the queue again, because a new push cancels the run in progress.
- Older queue lines are kept in data/photo-queue-archive.txt. Append new lines to data/photo-queue.txt only.
