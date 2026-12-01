# HANDOFF: Neon end-to-end fix (branch wip-neon-end-to-end-fix)

Date: 2026-12-01. Status: scan only, no code changed yet, nothing tested (no build or test runner available in this session; CI on the PR must run the tests).

Scope (owner request): (1) remove leftover Supabase from cart/checkout/filters, (2) dedupe near-duplicate product slugs + redirects + slug-uniqueness check in the V8 flow, (3) keep V8 publishing unrestricted (active=true automatic) but make the generator clean (split sections only on explicit headings, strip "not confirmed" placeholders), (4) lean product template + >=4 static inbound links per product + true lastmod from Neon, (5) CI gate for escaped HTML / raw Markdown links / bad canonicals in p/*.html.

## Findings (step 1: Supabase leftovers)
- mobile-shell/app.js: no "supabase" string found by code search (catalogue already reads Neon).
- shell-route-loader.js: clean (only a comment mentions the removed Supabase prefetch).
- checkout-deferred.js (still the cart/checkout engine): CFG.sbUrl / CFG.sbKey / CFG.sbRef point at the DELETED project oewvtbnmyombbtggamor. Still used for:
  - placing the order: POST sbUrl/rest/v1/orders (v1). checkout-deferred.v2.js already redirects this to Neon + Supabase ("both"), success if either accepts; if a v2 exact-match edit fails it falls back to v1 and orders then go ONLY to the dead Supabase.
  - voucher check: sbUrl/rest/v1/rpc/check_voucher (Neon has check_voucher).
  - sold-out lookup: sbUrl/rest/v1/stock (Neon has NO stock table).
  - card flow: stkFn() -> sbUrl/functions/v1/paystack-* (card is disabled: CFG.card=false; functions deleted).
  - login session: reads localStorage key sb-<ref>-auth-token (harmless, always null now).
- "Pay with M-Pesa" is the manual Paybill 714777 + typed transaction code flow, not STK push, so it does not depend on the deleted edge functions.
- Other files still containing "supabase": imagekit-url.js, img-protect.js, checkout-handoff? (not matched), admin-*.js (insights, bulk, extras, quotations, services, photo-ai, service-media). Not yet read.
- Neon (project restless-shape-79120240, db stermont) has: orders (policies: orders_guest_insert, orders_admin_read, orders_admin_update), check_voucher(), track_order(), get_store_catalog(), price_4tier(), vouchers, storefront_products. Missing: stock table, any slug-redirect/history table.

## Done
- Branch created from main (f8a6ce6).

## Left / next steps
1. Patch checkout-deferred.js and checkout-deferred.v2.js together (v2 matches exact strings in v1): order insert, voucher RPC and sold-out lookup go to Neon only; drop sbUrl/sbKey/sbRef; keep a Neon-only fallback so a failed v2 edit does not send orders to a dead host. Bump the ?v= for any changed script in index.html/checkout.html.
2. Read and clean imagekit-url.js, img-protect.js, admin-*.js references.
3. Confirm Neon Data API exposes orders insert for the anon role end-to-end (test insert on a Neon branch, not production).
4. Steps 2-5 of the owner request.

## Decisions
- Task handoff kept in this file (repo convention is one HANDOFF-<task>.md per task) instead of rewriting the 13 KB HANDOFF.md.
- Photo-queue pushes for V8 product batches must go to main (workflow trigger); everything else stays on wip- branches.
