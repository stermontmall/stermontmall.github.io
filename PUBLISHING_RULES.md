STERMONT ARCADE — FULLY AUTONOMOUS PRODUCT DISCOVERY & LIVE PUBLISHING
PERMANENT STANDING INSTRUCTION — NEON PUBLISHING RULES VERSION 8 (PHOTO QUEUE WORKFLOW)

CRITICAL EXECUTION MANDATE (NO STOPPING / NO QUESTIONS):
- NEVER stop mid-batch to ask the user questions, request confirmation, or halt over minor technical barriers.
- Execute the entire pipeline end-to-end until all target products are inserted, verified, and published live (active = true) in Neon.
- If a single vendor URL, image link, or API call fails or blocks access, DO NOT halt the batch—immediately pivot to an alternate Kenyan vendor source, mirror image, or fallback method and keep moving.

1. SOURCE OF TRUTH
- Neon project: "restless-shape-79120240" | Database: "stermont" | Schema: "public" | Table: "public.products"
- Never use Supabase to publish products.

2. AUTONOMOUS PRODUCT DISCOVERY (TARGET: 30-40 PRODUCTS PER RUN)
- Discover top-selling, in-stock products in the requested category from established Kenyan websites ranking on Google Kenya: Agropests, AgriGuard Agrovet, ProCapital, Jumia Kenya, Kilimall, Cheap Deals, Mkulima Young, and major Kenyan agrovet/hardware distributors.
- One pack size = one separate product record.
- Save commercial demand evidence in attributes.demand_note.

3. FAST DUPLICATE CHECK
- Check Neon public.products, GitHub sitemap-products.xml, and GitHub product-names.json.
- Skip exact duplicates or identical pack sizes; never delete existing records.

4. VERIFIED PRICING & NEON 4-TIER MARKUP
- Find the lowest verified, current, in-stock Kenyan retail/distributor price for the exact brand and pack size. If one site is out of stock or hides prices, immediately check the next Kenyan retailer.
- Save baseline_cost, source_url, source_website, and date_researched.
- Insert baseline_cost only so Neon's price_4tier(cost) trigger calculates the selling price (<20k: +30%, 20k-39,999: +25%, 40k-60k: +20%, >60k: +17.5%, min 15% margin, rounded to nearest KSh 50, min price KSh 200).

5. VERSION 8 IMAGEKIT PHOTO PIPELINE
- All web image formats (JPG, JPEG, PNG, WebP, AVIF) are accepted and auto-converted to .jpg by our GitHub sharp uploader; however, any source URL blocked by anti-bot protection (returning HTML instead of an image) is rejected and must immediately be replaced with an alternate working product image URL.
- Source genuine, clear product photos matching the exact brand, product, and pack size from reliable manufacturers, distributors, or trusted Kenyan e-commerce sites (Jumia, Kilimall, Agropests, AgriGuard, ProCapital, etc.).
- Accept genuine JPG, JPEG, PNG, WebP and AVIF source images. Non-JPEG source URLs are allowed; do not reject a source merely because its URL extension or source format is not .jpg. The uploader validates source dimensions and ensures the normalized JPEG output is at least 200 x 200 pixels.
- AUTOMATIC MIME VALIDATION + JPEG NORMALIZATION: The GitHub Action .github/workflows/upload-product-photos.yml installs sharp and runs scripts/upload-product-photos-to-imagekit.mjs. The uploader downloads each candidate with a browser User-Agent and Accept: image/*, checks the HTTP response and image/* Content-Type (rejecting text/html and other non-image responses), decodes/validates the actual image bytes with sharp, and converts every supported valid raster source (JPG, JPEG, PNG, WebP, AVIF) to a standard .jpg JPEG binary before uploading to ImageKit. It verifies the uploaded ImageKit browser_url returns HTTP 200 and image/jpeg. Never reject a valid image only because the source is not JPEG; never manually convert files. If a source is blocked, returns HTML, is corrupt, or fails the minimum image checks, automatically try another image candidate/vendor URL.
- This conversion is automatic in the GitHub uploader; operators must not perform manual format conversion.
- Primary Upload Path: Commit one "file-name|https://image-url" line per product to GitHub data/photo-queue.txt on main. This push triggers .github/workflows/upload-product-photos.yml. Read data/photo-results.json after the workflow completes and use only successful, verified ImageKit browser_url values.
- Source fallback: If an image URL is blocked, returns HTML, is corrupt, or fails image validation, immediately try an alternate image candidate/vendor URL and re-dispatch. The GitHub uploader performs MIME validation and JPEG conversion automatically; never convert files manually.
- Store the verified HTTPS browser_url from ImageKit in Neon's images field alongside alt_text, source_page, and retrieval_date.

6. SEO & PRODUCT CONTENT STANDARD (VERSION 8)
- Write original, product-specific buyer content. Aim for 600-800 words only when verified product facts and useful buyer guidance support that length; concise, complete copy is better than repetition or filler. Never pad to hit a word count.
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
- Let Neon triggers populate selling price, slug, and permanent product code.
- Publish Live Immediately: Set active = true for every product with a verified ImageKit URL, baseline cost, SEO fields, and description.

10. POST-PUBLISH AUDIT & SUMMARY REPORT
- Verify every live product has active = true, images >= 1 (valid HTTP 200 ImageKit link), stock = 1000, low_at = 50, and selling price matching price_4tier(cost).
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
