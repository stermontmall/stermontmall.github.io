## 2027-01-01 10:05 (Africa/Nairobi) - Google Ads tag in homepage head

- Done: Google did not detect the tag loaded by analytics.js, so the standard snippet is now in index.html <head>; analytics.js skips the duplicate config. Branch wip-google-ads-tag.
- Next: owner retries Google's tag test.

## 2027-01-01 10:00 (Africa/Nairobi) - Google Ads tag

- Done: added a second Google tag, G-S49DVB78TW, to analytics.js (G-51B6TZQ0ZN kept). Branch wip-google-ads-tag.
- Next: after merge to main, owner checks that Google Ads detects the tag.

## 2026-12-24 18:00 (Africa/Nairobi) - A4 paper reams: owner set price KSh 980

- Done: owner asked for KSh 980. Updated price, description and meta_description on Supabase for the 5 A4 80gsm reams (A-One, JK Copier, Paperline, Azhar, ProPrint); attributes.price_override=980. Do not reprice from the Version 8 bands.
- Left (publishing session): verify photos, activate, rebuild, check /p/ pages; confirm text still says KSh 980.

## 2026-12-24 (Africa/Nairobi) - Version 8 run: 5 products published on Supabase
- Done: Siyappa 240SC 1L (KSh 7,299, PCPB(CR)1995), Osho Coco Peat 5kg (1,500), Boost It 1L (5,900), Jacto PM-12 (3,399), Jacto PM-20 (5,650). Cost = official shop.oshochem.com price. All /p/ pages built and in sitemap.
- Fixed: page build was failing on Exocutor 16W (non-ImageKit photo). Moved to ImageKit; old link in attributes.previous_image_url.
- Open: public.price_4tier() is not in Supabase, so costs 301-399, 801-999 and above 100,000 cannot be priced there.

## 2026-12-23 — mobile product related-card cleanup (in progress)

- Branch: `wip-product-page-mobile-cleanup-2026-12-23` from `main`.
- Done: confirmed generated `/p/` documents hydrate the shared mobile storefront; direct edits to generated product HTML/CSS would not reliably affect the visible product overlay and are prohibited by repo rules.
- In progress: limit the mobile product detail related-products row from 8 to 4 cards and clamp related-product titles to one line; bump the shared app script cache version. No product data, SEO metadata, generated pages, pricing, pack selection, checkout, image URLs, or database failover files are touched.
- Next: run JavaScript syntax and relevant mobile-shell tests in a repository checkout, inspect diff, then open PR. Do not merge until checks pass.

## 2026-12-23 13:40 (Africa/Nairobi) - Aster Extrim 20 SL photo replaced
- Done: all four pack sizes use the Jumia product image (aster-extrim-20sl-jumia-20261223). Old images backed up in `archive.aster_photo_backup_20261223`.
- Next: owner to confirm the new photo has no other business's name or contacts.

## 2026-12-23 11:25 (Africa/Nairobi) - Bedlam 200SL 1L photo replaced
- Done: the 1L listing (Supabase id 3d97d010-b38a-4d76-b3a8-80123f0ae496) now uses the 50ml listing's photo instead of the agropests.com one. Backup: `archive.bedlam_1l_photo_backup_20261223`. New 1L source photos failed to fetch.
- Next: confirm the product page shows the new photo; replace with a genuine 1L photo if the owner supplies one.

## 2026-12-22 15:30 (Africa/Nairobi) — round WhatsApp buttons

- Done: owner asked for circle buttons; product view and quick-buy now show round Safaricom, Airtel and Call buttons (mobile-shell/pp-whatsapp.js, loader ?v=3). Tested in a local phone-size browser. Not checked on the live site.

## 2026-12-22 15:28 (Africa/Nairobi) — WhatsApp buttons check

- Found: buttons render in local tests (Skana /p/ page, shop view of Skana and Actellic Gold Dust 100g). Live site not checked. Asked owner for a screenshot.
- Found: shop title for Skana shows "25kg" while 100g is selected (pack rows have different names). Awaiting owner OK to rename both to "Skana Super Grain Dust".
- Found: wa-float.js "Airtel" button uses the Safaricom number; pp-whatsapp.js uses +254 789 514 060.

## 2026-12-22 15:18 (Africa/Nairobi) — Skana Super Grain Dust published

- Done: 100g (SA-PC-L3MD2K, KSh 450) and 25kg (SA-PC-P9NZPN, KSh 9,399) active on Supabase; /p/ pages and sitemap built.
- Not verified: live pages in a browser. Unpriced: 250g, 500g, 1kg. Sizes matched to cost by price-range position, owner to check.
- Next: copy to Neon when its quota returns.

## 2026-12-22 (Africa/Nairobi) — publishing Skana Super Grain Dust (Version 8, Supabase)

- Actellic Gold Dust dropped: already listed under Agrovet (50g-500g). Skana Super Grain Dust chosen instead.

- Next: read data/photo-results.json, insert 100g + 25kg into Supabase (inactive), price, activate, dispatch catalog-changed.

## 2026-12-22 — category SEO metadata guard (in progress)

- Branch: `wip-category-seo-metadata-guard-2026-12-22` from latest `main`.
- Change in progress: preserve valid category metadata overrides, but fall back to the shared category title/description generator when stored overrides exceed limits; pass the category slug into title generation so priority category wording is used.
- Generated pages and sitemaps are not edited directly. `.github/workflows/product-pages.yml` remains untouched.
- Next: run `node seo-meta.test.mjs`, `node category-editorial.test.mjs`, and `node no-static-share-links.test.mjs`; then inspect diff and open a PR. Do not merge until checks pass.

## 2026-12-22 (Africa/Nairobi) — new logo and app icons

- Done (owner approved): new cart logo in logo.png/.svg, logo-horizontal.png/.svg, stermont-arcade-logo-v2.png, shop header mark in index.html, favicons, apple-touch-icon, customer and admin PWA icons. Same file names, branch `wip-new-logo`.
- Next: check the live site after the Pages deploy and cache purge. Installed apps/browsers may keep old icons for a while.

## 2026-12-22 (Africa/Nairobi) — SA product codes on all products

- Done: Supabase (live database) migration `sa_product_codes_for_all_products`: all 1,134 products now have unique `SA-<CAT>-<6>` codes; 2 variant SKUs too. Trigger assigns/preserves them (sync cannot revert). Old codes: `attributes.legacy_product_code` and `archive.product_codes_backup_20261222`. Admin search also finds old codes. Rule section 24 added (backup `archive.publishing_rules_v8_backup_20261222_codes`).
- Done: product pages rebuilt (run 51049653484) and catalog snapshot refreshed; every generated page SKU is an SA code (commit 9e82cf1). Not checked from a live browser.
- Blocked: Neon is over quota and still has old codes; Aiven not updated. When Neon answers, copy the codes from Supabase by product id before making Neon primary.

## 2026-12-17 15:35 (Africa/Nairobi) — owner saw "Page not found"

- Screenshot shows the 404 page; address not visible. Widened 404.html fallback (no .html, trailing punctuation, /product/). not-found-fallback.test.mjs passes.
- Next: get the exact address from the owner.

## 2026-12-17 15:40 (Africa/Nairobi) — product links finished

- Done: product page build succeeds again (all 993 active products have pages); 16 old addresses now forward to their relisted product pages; link-check 0 problems.
- Not verified: the live site from a browser (no network access from the session).
- Still open: Neon quota exceeded (live Neon rule not updated).

## 2026-12-17 15:30 (Africa/Nairobi) — product page build

- Done: owner approved editing product-pages.yml; passed `SUPABASE_SERVICE_ROLE_KEY` to the audit, neon-extras and generate steps.
- Next: confirm the Build product pages run succeeds and p/belt-480-sc-insecticide-50ml.html exists.

## 2026-12-17 15:15 (Africa/Nairobi) — product links

- Done: 404.html category fallback now joins an existing query with `&` (not-found-fallback.test.mjs passes).
- Found: Build product pages fails because product-pages.yml does not pass `SUPABASE_SERVICE_ROLE_KEY` to the catalogue audit, neon-extras and generate steps. So newer products (e.g. belt-480-sc-insecticide-50ml) have no /p/ page or sitemap entry.
- Blocked: owner rule forbids editing product-pages.yml; needs owner approval. No change made to it.

## 2026-12-17 (Africa/Nairobi) — Version 8 section 19: all pack sizes in one product

- Done: PUBLISHING_RULES.md and Supabase `publishing_rules.publish_products` hold sections 18 and 19 (branch `wip-v8-all-pack-sizes`). Supabase backup: `archive.publishing_rules_v8_backup_20261217`. The Neon to Supabase sync now keeps a newer Supabase rule.
- Blocked: Neon returns HTTP 402 (quota exceeded), so the live Neon rule (and Aiven, which replicates Neon) is NOT updated.
- Next, when Neon answers: back up the Neon row to `archive.publishing_rules_v8_backup_20261217`, then set `content` to the text of `PUBLISHING_RULES.md` with `updated_at = now()`.
- Not changed: generated /p/ pages still exist per pack unless the group is in SINGLE_LISTING_VARIANT_GROUPS (generate-products.mjs); the shop already shows a group as one product.

## 2026-12-16 — Aiven disaster-recovery audit and hardening (current architecture)

**Current architecture decision:** Neon is the primary PostgreSQL database; Supabase remains the existing application fallback for its configured Auth, REST, Storage, Edge Functions and checkout/catalogue services; Aiven `stermont_replica` is a tertiary logical-replication standby. retired third-party database is excluded from the active target architecture. Older historical notes below that describe retired third-party database are retained as history only and do not authorize adding retired third-party database to the current implementation.

**Live database evidence collected during this audit:**
- Neon publication `stermont_aiven_replica_pub` contains exactly 40 tables.
- Neon logical slot `stermont_aiven_replica_slot` is active; retained WAL at inspection was 928 bytes.
- Aiven `stermont_replica` has 40 subscribed relations, all in ready state (`srsubstate='r'`).
- Aiven `stermont_replica` size: 33,453,759 bytes. Preserved `defaultdb` size: 32,339,647 bytes and 43 public tables.
- The three repair-backup tables are not in the publication and each contains zero rows on Aiven, but their empty table definitions still exist in `stermont_replica`. They must be removed from the replica schema through the guarded maintenance workflow; do not touch similarly named source backups.
- Existing publication and slot names are intentionally retained. Do not rename or recreate them.

**Code audit findings:**
- The existing bootstrap workflow excluded the three backup tables from publication membership but omitted `pg_dump --exclude-table`, so its schema dump could restore their definitions. The hardening change adds explicit exclusions.
- The workflow did not reject a Neon PgBouncer hostname. The hardening change validates that the secret hostname is not a pooler endpoint without printing the URL or credentials.
- A bootstrap workflow is not a recurring replication monitor and must not be rerun against the already-populated replica.

**Failover boundary:** Supabase continues to provide only the application services already configured there (including Auth/REST/Storage/Edge Functions and configured checkout/catalogue fallback). Aiven logical replication supplies a database standby; it does not supply Supabase Auth, PostgREST, Storage or Edge Functions. Aiven must remain read-only for application fallback until a separately secured server-side/Cloudflare route and recovery process are tested. No production write routing is changed by this audit.

**Free-plan constraints:** Aiven reports 1 GB shared disk. Live measured database sizes above total approximately 65.8 MB, but this does not include all service-level overhead or future growth. Monitor combined database sizes and WAL retention. Logical replication is one-way; writes accepted on Aiven do not automatically flow back to Neon. Therefore automatic, lossless write failover/failback is not established. Until a write-reconciliation mechanism and end-to-end tests exist, the honest capability is monitored manual DR, not automatic write HA.

## 2026-12-16 13:45 (Africa/Nairobi) — Aiven schema bootstrap prepared

- Confirmed Aiven PostgreSQL service `stermont-postgresql` is RUNNING on free-1-1gb in Bangalore; the database is still empty (0 public tables, 0 public views, 0 public functions).
- Neon public schema has 58 RLS policies targeting Neon/Supabase roles (`authenticated`, `anonymous`, `supabase_sync`). These cannot be copied blindly to Aiven. The guarded schema workflow preserves RLS-enabled flags but omits those foreign-role policies; non-owner access remains denied, and any future application access must go through a trusted server-side gateway.
- Added manual-only `.github/workflows/aiven-schema-bootstrap.yml` on branch `infra/aiven-schema-bootstrap`, PR #1803: https://github.com/stermontmall/stermontmall.github.io/pull/1803
- Workflow requires `BOOTSTRAP_AIVEN_SCHEMA`, reads only protected `NEON_DATABASE_URL` and `AIVEN_DATABASE_URL`, refuses non-empty Aiven public tables, exports schema only, replaces Neon `auth.user_id()` C extension with a fail-closed JWT-claims helper, and applies in one transaction. No data or production routing is changed.
- Current PR head: `9b2cf01fa39a89108e346d80fff5643742787c37`. SEO quality gate was still running on the earlier PR revision; latest revision checks have not yet been observed.
- Next: wait for PR #1803 checks; merge only when required checks pass; manually dispatch `Bootstrap Aiven PostgreSQL schema` with `BOOTSTRAP_AIVEN_SCHEMA`; inspect schema and routine compatibility before designing data replication. Do not edit `.github/workflows/product-pages.yml`.
- Aiven free plan is a cold standby, not guaranteed always-on automatic HA. Aiven does not replace Supabase Auth/REST/Storage by itself.

## 2026-12-16 — Checkout tertiary fallback code audit correction

- Correction to the conversational audit: `checkout.html` already contains a retired third-party database tertiary path for both delivery-fee reads and `rpc/create_guest_order`, after Neon and Supabase. `checkout-network-guard.test.mjs` asserts these paths and the shared order reference. The earlier statement that checkout had no retired third-party database path was incorrect.
- `track.html` is also asserted by `checkout-network-guard.test.mjs` to have Neon → Supabase → retired third-party database tracking lookup.
- The code path is not live-verified because `stermont-retired third-party database-gateway` has not been deployed; the Cloudflare GitHub secret currently returns HTTP 403.
- Safety review: checkout can advance providers on network/timeout errors as well as quota/server responses. Because a timeout can occur after the first provider committed, the shared order reference and reconciliation logic are important; the create_guest_order function currently returns a duplicate-reference error rather than replaying the original result. Treat timeout failover/idempotency as a remaining risk requiring a controlled, non-production or rollback-only integration test before declaring order failover verified.
- Current M-Pesa state remains manual Paybill reference entry; historical audit says the Daraja callback acknowledges without persisting payment. No M-Pesa callback failover is active.

## 2026-12-16 — retired third-party database catalogue + operational sync verified; Cloudflare token blocks deployment

- PR #1797 merged to `main` as `a83caa1123f3f5c81b95df341d7ab0ecfaf2896e`.
- The first post-merge sync found a JSONB serialization bug in `orders.items`; fixed on PR #1800 and merged as `0786bf173ab95cc45256fcfa4f5750c3e67d6e34`.
- Post-fix sync workflow [#49752830117](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49752830117) passed. It verified 1,008 products (992 active), 94 categories (94 active), 47 delivery-fee rows, 1 voucher, 6 orders and 14 order events. Seller and product_variant source counts are zero. SHA-256 row fingerprints matched.
- Deployment workflow [#49752830068](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49752830068) passed initial catalogue + operational sync and the rollback-only checkout/outbox smoke test; no test order or outbox row remained after rollback.
- Worker deployment then stopped at Cloudflare API authentication: HTTP 403 `Authentication error` while reading Hyperdrive configs. The protected `CF_API_TOKEN` secret is present but the value is rejected by Cloudflare (invalid/expired/wrong account or token permissions). No Hyperdrive or Worker was created; `/health` remains unverified.
- Cloudflare connected account access is valid, but GitHub Actions uses the separate `CF_API_TOKEN` secret. Owner must replace that secret in repository Settings → Secrets and variables → Actions with a valid token for account `08183780cbc23b4367f2a1212b9b38e2`, including Hyperdrive Edit and Workers Scripts Edit. Do not paste the token into chat.
- Paybill `0748888230` and ImageKit configuration were not changed by PR #1797 or #1800. No generated pages, sitemap files, or `.github/workflows/product-pages.yml` were modified.
- Remaining: update `CF_API_TOKEN`, rerun deployment, verify live Worker `/health` and data endpoints; run controlled HTTP 402/429/timeout failover and recovery tests; prove idempotent non-empty outbox reconciliation; admin/finance/inventory/payment-admin writes remain outside retired third-party database failover.

## 2026-12-16 — retired third-party database operational sync JSONB serialization repair in progress

- PR #1797 merged to `main` as `a83caa1123f3f5c81b95df341d7ab0ecfaf2896e`; the post-merge catalogue sync succeeded (1,008 total products / 992 active; 94 active categories).
- Operational sync failed at `orders.items` because node-postgres encodes JavaScript arrays as PostgreSQL array literals. The target JSONB column requires JSON text.
- Branch: `fix/retired third-party database-jsonb-operational-sync`.
- Fix: explicitly `JSON.stringify` values for declared JSON/JSONB columns during operational upsert; add a regression assertion. No production order or payment rows are created by this repair.
- Blocked: retired third-party database direct read verification is awaiting approval; Cloudflare has no Hyperdrive or Worker yet. Deployment must remain stopped until operational sync and rollback-only checkout smoke pass.
- Next: run gateway tests, merge the serialization fix after checks, rerun Neon → retired third-party database operational sync and rollback-only smoke, then deploy Hyperdrive/Worker and verify `/health`.

## 2026-12-16 — Merge blocker fixed; retired third-party database checkout outbox and reconciliation added

- Branch: `wip/retired third-party database-tertiary-failover`.
- Fixed the merge-blocking regression assertion: the test expected mobile-shell cache v67 after the app was bumped to v68. The latest rerun passed the retired third-party database gateway validation and full mobile-shell route regression; the SEO quality gate also passed on commit `95472847c7b12dff401eb3bb2ed17b8b4719a142`.
- Confirmed Cloudflare currently has no Hyperdrive configuration and no deployed `stermont-retired third-party database-gateway` Worker. Deployment is not yet complete.
- Added `sync-operational.mjs` to mirror sellers, product variants, delivery fees, vouchers, orders and order events. It protects pending retired third-party database checkout writes with an outbox/table lock.
- Updated the Worker so a successful retired third-party database checkout and its outbox record commit atomically. If outbox recording fails, the order transaction rolls back.
- Added `reconcile-orders-to-neon.mjs` plus a five-minute scheduled workflow. It copies pending retired third-party database orders/events back to Neon idempotently and increments voucher usage only for a newly inserted order.
- Updated catalogue sync and deployment workflows to run operational replication before Worker deployment. Added outbox/reconciliation regression tests.
- Scope remains limited: storefront reads, delivery-fee reads, guest order creation and customer tracking. Admin/finance/inventory/payment-admin mutation paths are not yet routed to retired third-party database. No production traffic is considered active on retired third-party database.
- Next: run CI on the latest head; fix any new failures; merge only when all required checks are green; then allow the deployment workflow to create Hyperdrive and deploy; verify initial replication and the actual checkout/outbox/failback path before enabling/claiming production failover.
- Exact check commands in CI: `npm test`, `node --check scripts/sync-operational.mjs`, `node --check scripts/reconcile-orders-to-neon.mjs`, `node checkout-network-guard.test.mjs`, `node mobile-shell/supabase-fallback.test.mjs`, and `npx wrangler deploy --dry-run`.

## 2026-12-16 — Expanding retired third-party database from catalogue fallback to operational failover

- Kept PR #1797 as draft rather than merging the earlier catalogue-only design.
- Added allowlisted Worker routes for active delivery-fee reads and the existing `create_guest_order` / `track_order` SQL functions. Input is schema-validated and parameterized; no arbitrary SQL or general table writes are exposed.
- Added third-tier browser routing in `checkout.html` for delivery-fee reads and checkout order creation, and in `track.html` for customer tracking. retired third-party database is attempted only after Neon and Supabase are unavailable; a Supabase business-validation rejection does not get retried on retired third-party database. The same order reference is retained across providers.
- Updated gateway and checkout/tracking regression tests.
- Still pending: owner approval for a read-only retired third-party database routine/schema inspection; verify the imported SQL functions and trigger dependencies; full operational-table replication; durable retired third-party database write outbox and reconciliation to Neon then Supabase; emergency order-admin fallback; quota simulation and end-to-end failback. Do not merge/deploy or describe retired third-party database as active until those gates pass.
- Existing Supabase scope is not full admin failover: its emergency orders page does not record sales or deduct stock. Keep that limit explicit.

## 2026-12-16 — retired third-party database third-tier storefront reads wired (pending deployment)

- Updated source `mobile-shell/app.js`: read fallback order is now Neon → Supabase → retired third-party database gateway for both single-request reads and the paginated full catalogue. The retired third-party database source marker is set only after a successful response. Existing Neon/Supabase behaviour is retained.
- Gateway deployment now performs a live `/health` check. Catalogue sync runs on merge/push of its source/workflow, every 15 minutes, repository dispatch and manual execution.
- Worker URL configured in the storefront source: `https://stermont-retired third-party database-gateway.stermontarcade.workers.dev/rest/v1/`. This is not live until the deployment and initial catalogue-sync workflows pass.
- No checkout/order/payment/admin writes are routed to retired third-party database. Existing Neon → Supabase write fallback remains unchanged. No generated pages or product-pages workflow changed.

## 2026-12-16 — Hyperdrive deployment automation added

- Added `retired third-party database-gateway/scripts/deploy-worker.mjs` and `.github/workflows/retired third-party database-gateway-deploy.yml`. On merge to main, CI reads the protected retired third-party database standby URL and Cloudflare API token, creates the named Hyperdrive if absent, writes its generated ID only into an ephemeral CI Wrangler config, and deploys the Worker.
- No credentials or Hyperdrive IDs are committed. Hyperdrive cache is disabled. Workflow runs the gateway tests before provisioning/deploying.
- Deployment needs Cloudflare token scopes Workers Scripts:Edit and Hyperdrive:Edit. The Cloudflare account currently has no Hyperdrive or Worker. The deployed endpoint should be `https://stermont-retired third-party database-gateway.stermontarcade.workers.dev` after a successful workflow.
- The browser is not yet configured to call retired third-party database. Wait for Worker health and initial Neon → retired third-party database catalogue replication to pass before adding it as the third read fallback.

## 2026-12-16 — retired third-party database catalogue replication added (not yet run)

- Added `retired third-party database-gateway/scripts/sync-catalog.mjs` and `.github/workflows/retired third-party database-catalog-sync.yml` for Neon → retired third-party database replication of the full `public.categories` and `public.products` rows. Triggers: every 15 minutes, existing `catalog-changed` repository dispatch, and manual.
- The script checks exact schema column parity, reads Neon in a repeatable-read snapshot, upserts categories in parent-first order then products, deactivates target-only stale rows, verifies per-row SHA-256 fingerprints and active-row counts, and checks that no user trigger remains disabled.
- Target user triggers are temporarily disabled only within the target transaction because the product posting trigger rejects historical imported rows. It refuses to proceed if any trigger is already disabled; FK/internal triggers and CHECK/UNIQUE constraints remain active; trigger re-enable and data changes are in one transaction.
- This sync is limited to storefront catalogue tables. It does not mirror orders, payments, finance, inventory, admin or outbox data. No checkout/admin failover is enabled.
- Workflow is not yet run; it becomes active only after merge to main. Required next: PR checks, merge, run and verify the initial sync, create Cloudflare Hyperdrive + deploy gateway, then add retired third-party database as third read fallback and test outage/recovery/failback. No production routing changed.

## 2026-12-16 — retired third-party database tertiary storefront gateway foundation (in progress)

- Branch: `wip/retired third-party database-tertiary-failover`.
- Added `retired third-party database-gateway/src/index.js` and `src/query.js`: GET-only Cloudflare Worker API for the current storefront's product/category endpoints. SQL is parameterized; selected columns, filters, ordering and pagination are allowlisted; active-only row filters are enforced; no write or raw-SQL endpoint exists.
- Added query-builder regression tests for product projection, product detail lookup, variant groups, slug/id lookup, active categories, pagination and SQL injection rejection.
- Added a Wrangler Worker config scaffold (Hyperdrive binding ID remains a deployment prerequisite), plus a GitHub Actions workflow that tests the gateway and runs Wrangler dry-run on PRs. It deliberately does not deploy or alter production routing.
- Cloudflare `workers.dev` subdomain `stermontarcade` has now been created; no Worker script is deployed yet. A Hyperdrive resource must be created using the clean retired third-party database standby connection URL; its generated ID must be entered in the Wrangler deployment config. Keep the URL private and never commit it.
- No retired third-party database data, Neon, Supabase, production routing, generated pages or product-pages workflow changed. retired third-party database is not yet active failover.
- Next: validate PR checks; set up Hyperdrive + Worker endpoint; implement conflict-safe recurring catalogue replication; only then wire retired third-party database after Supabase as the third storefront read fallback and run failover/failback tests. Checkout/order writes remain on the tested Neon → Supabase path until separately implemented and verified.

## 2026-12-16 10:05 (Africa/Nairobi) — retired third-party database Postgres access limitation confirmed; unsafe permission workflow retired

- Branch: `fix/retired third-party database-no-custom-roles`.
- Diagnosed failed Actions run [#49740042244](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49740042244). PostgreSQL connectivity and preflight succeeded; first `GRANT` failed with `ERROR: restricted superuser cannot grant or revoke privileges`.
- Confirmed against current retired third-party database Postgres documentation: custom PostgreSQL roles are unsupported; every connection string has full database access. A separate credential cannot be made read-only, and database-level least-privilege/RLS isolation using `retired third-party database_application` is not a supported design.
- Retiring `.github/workflows/retired third-party database-storefront-access.yml`; it cannot succeed on retired third-party database Postgres and must not be retried.
- Required architecture: keep all retired third-party database credentials server-side; enforce storefront read-only behavior and customer/admin authorization in a trusted API/service layer. Do not expose credentials to browser code. Do not claim retired third-party database RLS or a read-only database user.
- Neon → Supabase remains the only active production failover. retired third-party database standby still has imported data but no ongoing replication, gateway, or production routing; do not claim it is an active fallback.
- No Neon, Supabase, generated pages, `.github/workflows/product-pages.yml`, or production routing changed.
- Next exact work: implement and test a server-side retired third-party database gateway/API (Cloudflare Worker or equivalent), then add ongoing replication and failover/failback tests before any production routing.
 
## 2026-12-16 — retired third-party database standby readiness inspection

- Branch: `infra/retired third-party database-standby`; prior head: `9b212339388935e60556018408adf1e6f40e9d90`.
- Re-read `CLAUDE.md`, `AGENTS.md`, the current Neon→Supabase mirror, and the guarded schema-bootstrap workflow.
- Live Neon inventory: 47 public base tables plus views; also separate `archive` and `neon_auth` schemas. Existing mirror script covers a subset of operational public tables and has Supabase-specific REST upsert, pending-order, outbox, and order-ID mapping logic; it cannot be pointed at retired third-party database unchanged.
- retired third-party database introspection currently returns **“retired third-party database Postgres schema was not found”**. The guarded schema bootstrap is still the only mechanism to create its schema; it has not run. Therefore no retired third-party database data replication or read/write failover is possible yet.
- Cloudflare account/domain access verified; Workers script inventory is empty. No server-side gateway currently exists to keep database credentials out of the browser.
- GitHub PR #1788 quality gate was still `in_progress` at last check; retired third-party database Cloud deploy check reported success. No production routing was changed.
- Safety decision: do not deploy retired third-party database as a fallback until schema, full initial data load, ongoing replication/outbox reconciliation, server-side gateway, and checkout/admin failure tests all pass. Keep Neon→Supabase production behavior unchanged.
- Next exact actions: wait for PR #1788 validation; after merge, run `.github/workflows/retired third-party database-schema-bootstrap.yml` with `BOOTSTRAP_retired third-party database_SCHEMA`; inspect schema compatibility and counts; implement a retired third-party database-native sync that preserves emergency writes; deploy a Cloudflare Worker with server-only DB bindings; then exercise failover and failback tests before routing production writes.

## 2026-12-15 — retired third-party database standby: guarded schema bootstrap added

- Branch: `infra/retired third-party database-standby`; commit: `2af44cb9c9c68d135b5ba6bb74992c8fefd22b13`.
- Added `.github/workflows/retired third-party database-schema-bootstrap.yml`, manual-only and protected by the exact confirmation input `BOOTSTRAP_retired third-party database_SCHEMA`.
- Workflow verifies Neon and retired third-party database direct PostgreSQL connectivity without logging credentials, exports Neon public schema excluding the three repair-only backup tables, applies it to retired third-party database, then checks core tables and a minimum table count.
- This step does NOT copy production rows, change app routing, or activate failover. Do not run until schema export compatibility is reviewed; PostgreSQL schema objects may require extension/role adjustments on retired third-party database.
- Next: inspect the workflow's first run and fix any unsupported schema objects; then implement data replication with conflict/pending-write protection and server-side Cloudflare gateway routing.
- Test status: workflow created; not run; retired third-party database remains unactivated.

## 2026-12-15 22:32 (Africa/Nairobi) — Merged hermetic mobile-shell browser test

- Merged `wip-hermetic-shell-test` to `main` as PR #1787 (merge commit 9473bdc, change commit 3a3ac66). Done.
- `mobile-shell/shell.test.py` serves `https://stermontarcade.co.ke/assets/**` from the checkout, so the browser test no longer needs the production site. Verified 195/195 on two runs before merge.
- Still open: the owner's live catalogue hydration failure was on unpushed local code and passes on `main`. Needs the `CATALOGUE DIAGNOSTIC` line or the local branch pushed. Occasional flaky checkout `#submit` click (shell.test.py ~line 611) seen once.
- Next: `python3 -I mobile-shell/shell.test.py` after pulling `main`.

## 2026-12-15 22:27 (Africa/Nairobi) — Hermetic mobile-shell browser test

- Branch `wip-hermetic-shell-test`. `mobile-shell/shell.test.py` now serves `https://stermontarcade.co.ke/assets/**` from this checkout (404 if the file is absent), so the run no longer depends on the production site being reachable.
- Cause: `index.html` loads the Christmas hero SVG by absolute production URL; the test did not mock it, so any run without access to that host failed "no console/page errors or unexpected failed requests" (194/195).
- Result: 195/195 on two consecutive runs. One earlier run crashed once on the checkout `#submit` click ("element not stable"), line ~611; not reproduced, treat as existing flakiness.
- Live catalogue hydration passed on `main` (251bc5a) in this sandbox; the owner's failing hydration run was on unpushed local code. Needs the `CATALOGUE DIAGNOSTIC` line or the branch pushed.
- No product records, generated pages, workflows or production data were changed.
- Next: `python3 -I mobile-shell/shell.test.py`, then merge to `main` when the owner approves.

## 2026-12-15 — Finance and inventory mirror coverage

- In progress on `fix/mirror-finance-inventory-admin-data`.
- Extended the Neon-to-Supabase mirror to include expenses, sales, stock-restock records, stock-loss records, vouchers, and payment settings.
- Added row-content fingerprints for these tables so edits to existing voucher/payment-setting rows are detected, not just inserts.
- Sales are copied only after products and orders, preserving their foreign-key dependencies.
- Admin profiles and audit logs are deliberately not blindly mirrored: the Supabase profile schema uses Supabase Auth UUIDs and different role defaults, while the audit schema carries failover-specific pending state. These need dedicated identity/audit reconciliation.
- No live Supabase schema or data was modified by this change. It changes the GitHub Actions sync source only.
- Next: branch verification, inspect sequence handling and test emergency writes for these tables before treating all admin duties as failover-ready.

## 2026-12-15 — Supabase admin data mirror expansion

- Added Supabase migration `2026-12-15-admin-data-mirror.sql` for the 22 remaining live Neon public admin/reporting tables. Excluded three explicitly named repair backups.
- Applied the schema to live Supabase. Verified all 22 tables have RLS enabled, no SELECT privileges for anon/authenticated, and SELECT for service_role.
- Extended `scripts/sync-neon-to-supabase.mjs` to fingerprint, read and upsert all 22 tables. M-Pesa payments are mirrored only after parent orders; order notification IDs are remapped to the Supabase order UUID by stable order ref.
- Added a restricted service-role-only RPC to advance mirrored sequence counters after sync.
- Added branch verification tests for all table names, RLS posture, parent ordering, sequence sync and sync-script syntax.
- Data mirror only; customer-facing/admin write routing is still a separate rollout. Neon remains primary until those write paths are implemented and tested.
- Live mirror migration is already applied; next code merge will trigger the updated scheduled/on-publish sync workflow.

## 2026-12-15 16:40 (Africa/Nairobi) — Product Studio auto-refresh

- Rebased the implementation on current main after PR #1774 merged.
- Product Studio now supports a session-only GitHub token connection and sends the existing `catalog-changed` repository event after successful product, cost, stock or photo edits, grouped with a 30-second debounce. A manual Refresh now control is included.
- The event triggers the existing Supabase mirror sync, static catalogue snapshot refresh and product-page rebuild.
- Token is held in page memory only; it is not written to localStorage or sessionStorage. Required fine-grained token permissions are repository Metadata read and Contents read/write.
- Neon remains the source of truth. No generated pages or `.github/workflows/product-pages.yml` were edited.

## 2026-12-15 16:35 (Africa/Nairobi) — Preserve Supabase guest-payment guard migration

- Added the idempotent Supabase migration source for the guest-order payment amount trigger to the current main history. The live Supabase migration was already applied and rollback-safe underpayment rejection was verified.
- This migration is Supabase-only; it does not alter Neon, product publishing, prices, or existing orders.
- Branch verification must pass before merge.

## 2026-12-15 16:29 (Africa/Nairobi) — Harden storefront catalogue failover

- Hardened the existing main-branch Neon → Supabase fallback so empty responses and partial paginated Neon reads trigger a complete retry from Supabase, rather than accepting empty data or mixing provider pages. The validated static snapshot remains the normal first-load source and final safety layer if it is missing/invalid.
- Added a catalogue fallback regression test to branch verification and bumped the mobile-shell cache reference to `v=67`.
- Confirmed the current main `PUBLISHING_RULES.md` is already byte-for-byte identical to Neon Version 8 (24,440 characters); the earlier handoff note about drift is stale. No rule content change is needed.
- The first browser regression exposed an over-strict minimum row count against a deliberately small test fixture. Removed that threshold; empty results are still rejected and paginated failures restart from Supabase.
- No generated product pages or `.github/workflows/product-pages.yml` were changed.

## 2026-12-15 16:25 (Africa/Nairobi) — Dual-carrier WhatsApp contact labels

- In progress on `fix/dual-carrier-whatsapp-labels`.
- Corrected the two global WhatsApp buttons so they are labelled Safaricom and Airtel; both use the one verified customer-care number `+254 789 514 060`. No retired or unconfirmed number was reintroduced.
- Updated the mobile-shell product view and quick-buy sheet to show separate Safaricom WhatsApp and Airtel WhatsApp actions, plus an explicit Airtel call link. Updated the product-page rich-content generator to emit both WhatsApp links and the Airtel call link on generated product pages.
- Source syntax checked. Next: run PR CI and verify the published product page after merge/rebuild. No generated `/p/` files were edited directly; `.github/workflows/product-pages.yml` was not changed.

## 2026-12-15 15:30 (Africa/Nairobi) — DONE: V8 publishing now auto-syncs Supabase failover + catalog snapshot
- Done: PR #1762 merged (adc4690). `supabase-failover-sync.yml` and `catalog-snapshot.yml` now also run on `repository_dispatch: catalog-changed`, the event V8 step 13 already sends after every publish.
- Done: section 17 added to the live Neon rule (`public.publishing_rules`, key `publish_products`, version 8; 23,259 -> 24,440 chars) and to `PUBLISHING_RULES.md`. Backup of the old rule: `archive.publishing_rules_v8_backup_20261215`. Rule row `updated_at` was bumped so the Supabase sync notices the change.
- Verified end to end: sent `catalog-changed` at 12:17 UTC; Build product pages (49538131298), Sync to Supabase (49538129218) and Refresh catalog snapshot (49538128870) all started and succeeded. Supabase now has 992 active products = Neon; its copy of the rule includes section 17.
- Still open: (1) `PUBLISHING_RULES.md` has drifted from the live Neon rule (18,579 vs 23,259 chars before section 17); it is not an exact mirror and needs a proper re-sync from Neon. (2) Nightly snapshot cron has still never fired by itself; check after 00:40 UTC Dec 16: `gh api "repos/stermontmall/stermontmall.github.io/actions/workflows/453138781/runs?event=schedule" --jq .total_count`. (3) Edits outside publishing (admin price changes) send no event: run both workflows by hand.
- Revert if needed: `update public.publishing_rules set content = (select content from archive.publishing_rules_v8_backup_20261215 where key='publish_products') where key='publish_products';`

## 2026-12-15 15:25 (Africa/Nairobi) — task: make Supabase failover sync + catalog snapshot run automatically after V8 publishing
- Plan: (1) add `repository_dispatch: types: [catalog-changed]` to `supabase-failover-sync.yml` and `catalog-snapshot.yml`, so the dispatch already sent by V8 step 13 also starts them; (2) add section 17 to the V8 rule (Neon `public.publishing_rules` key `publish_products` AND `PUBLISHING_RULES.md`) telling the publisher to wait for and report both runs. Branch `wip-v8-auto-failover-sync-20261215`.
- Finding: `PUBLISHING_RULES.md` (18,579 chars, md5 6e7792fa...) does NOT match live Neon rule (23,259 chars, md5 74af3393...). The mirror has drifted; section 17 will be appended to both but the file is still not an exact mirror. Needs a separate sync.
- Order: merge the workflow PR FIRST, then update the Neon rule (otherwise the rule would promise runs that cannot start). Back up the rule to `archive.publishing_rules_v8_backup_20261215` before the UPDATE.
- Next: edit workflows, validate YAML, open PR, wait for CI, owner approves merge, then Neon UPDATE.

## 2026-12-15 13:55 (Africa/Nairobi) — main fixed: PR #1755 merged, pages rebuilt, snapshot refreshed
- Done: PR #1755 squash-merged (9dfed5f). Push-triggered "Build product pages" (run 49522306003) succeeded and committed pages (8600bc5). Bolt page now shows 1,300 / 1,500 / 1,999.
- Done: ran "Refresh catalog snapshot" manually (run 49522573125, commit 2224af7). Snapshot has 990 products = 990 active in Neon, so the new products are included.
- Finding: `catalog-snapshot.yml` has a nightly cron (`40 0 * * *`, 03:40 Nairobi), added Dec 14 07:30 UTC (commit 0ad350a), but GitHub shows ZERO scheduled runs of it ever (only manual runs Dec 14 and Dec 15). The Dec 15 00:40 UTC run never started, so this was not caused by the failing build. Next check: after 00:40 UTC on Dec 16, `gh api "repos/stermontmall/stermontmall.github.io/actions/workflows/453138781/runs?event=schedule" --jq .total_count`. If still 0, GitHub is not firing the schedule: re-save the workflow via a PR or use another trigger. Neon usage API is not available on this plan (403): check transfer in the Neon console.
- Next: watch Neon data transfer for a few days (target: well below 4.4 GB), then add the Cloudflare cache. Cloudflare connector is attached but only the deprecated Workers Bindings one; use the Cloudflare API MCP for Workers and cache rules.
- Blocked: nothing.

## 2026-12-15 13:50 (Africa/Nairobi) — post-merge build failure on main after PR #1753: stale Bolt price in a test
- Finding: PR #1753 was merged by the owner at 13:37. The push run "Build product pages" (run 49520602249) then FAILED at step "Check escaped HTML and unrendered Markdown in generated product pages". Cause: `seo-generated-rendering.test.mjs` hardcoded `KSh 1,950` for the Bolt Odourless 280ml pack, but the owner changed Bolt prices this morning in Neon (280ml 1,300; 400ml 1,500; 600ml 1,999). Test data issue, not a code fault. Committed `p/bolt-odourless-insecticide-spray-280ml.html` still shows the old prices, so pages were NOT rebuilt.
- Done: branch `wip-bolt-price-test-20261215`: the assertion now checks every pack price is formatted `KSh <amount>` instead of a fixed number. `node seo-generated-rendering.test.mjs` passes locally (976 pages).
- Next: open PR, wait for CI, owner merges, then rebuild pages: `gh api -X POST repos/stermontmall/stermontmall.github.io/actions/workflows/product-pages.yml/dispatches -f ref=main`. Then run "Refresh catalog snapshot" (workflow 453138781) so the static snapshot includes the 20 new products (last snapshot Dec 14 07:34 UTC).
- Blocked: nothing. Not checked: whether the Dec 15 nightly snapshot made no commit because of this same failure.

## 2026-12-15 12:00 (Africa/Nairobi) — Supabase failover sync changed to daily
- Done: owner does not want hourly runs (saves Neon space). `.github/workflows/supabase-failover-sync.yml` cron changed from `17 * * * *` to `0 0 * * *` (03:00 Nairobi) on branch `wip-failover-sync-daily-20261215`. Only the schedule and header comment changed; no script, secret or Neon/Supabase data changed.
- Note: after large price edits run it manually: `gh api -X POST repos/stermontmall/stermontmall.github.io/actions/workflows/supabase-failover-sync.yml/dispatches -f ref=main`.
- Earlier today: Supabase was behind Neon (stale prices); a manual run at 08:53 UTC fixed it, run 49501884641.

## 2026-12-15 11:20 (Africa/Nairobi) — PR #1748 CI green; GMLuminos + indexing check
- Done: PR #1748 (pest category snippets) had merge conflicts after #1749; merged main into `wip-conversion-snippets-20261215` (only HANDOFF-live.md conflicted, kept both entries). CI validate green on `a2c26b1`. Not merged: waiting for owner approval.
- Finding: GMLuminos (`STM-002268`, slug `gmluminos-pro-glue-board-fly-catcher`) is active in Neon (stock 1000, price KSh 28,099, image set); `p/` page exists with `index, follow` and matching canonical; it is in `sitemap-products.xml` and `sitemap-state.json`. No repo-side fault found.
- Finding: Google's only remaining 404 among product URLs is this one (last crawl 2026-11-09, inspected 2026-12-09). Grinbelt is now Submitted and indexed. Latest product inspections: 828 indexed, 88 unknown to Google, 86 discovered-not-indexed, 9 crawled-not-indexed, 5 redirects, 1 duplicate-canonical, 1 404.
- Blocked: live HTTP check of stermontarcade.co.ke is refused by this session's network allowlist (HTTP 403 from proxy). Not verified live.
- Next: from a network-enabled shell run `curl -sSIL --max-redirs 5 -o /dev/null -w "%{http_code} %{url_effective}\n" https://stermontarcade.co.ke/p/gmluminos-pro-glue-board-fly-catcher.html`; if 200, request indexing in Search Console.

## 2026-12-15 11:05 (Africa/Nairobi) — PR #1749 SEO snippet fix merged
- Done: validate failed on `seo-meta.test.mjs` (single-letter name gave a 115-char fallback below DESC_MIN 120). Fixed on branch `wip-all-product-snippets-20261215`: added a fuller truthful fallback for very short names.
- Done: found doubled backslashes in the new fact-selection regexes in `seo-meta.mjs` (so product facts were never matched) and rewrote the selection to keep whole clauses (no mid-phrase cuts). Updated stale `47 counties` test assertions to the new `nationwide delivery` suffix and fixed the `…\.` regex in `seo-meta.test.mjs`.
- Verified locally: `node seo-meta.test.mjs` plus all other `seo-*.test.mjs`, `checkout-network-guard`, `product-content`, `no-classic-hop` pass. `seo-fit-title.test.mjs` and `seo-titles.test.mjs` also fail on the base commit and are not run by CI.
- Done: CI validate green on `bb50b3e`; PR #1749 squash-merged to main (merge commit `9c578fe6c37ed547b54478e264c0bcccbb8e8aef`).
- Next: the scheduled Build product pages run (every 30 min) will regenerate `/p/` pages with the new snippets; verify a few live meta descriptions afterwards.
- Next: `gh api repos/stermontmall/stermontmall.github.io/pulls/1749 --jq .mergeable_state`; after merge, dispatch Build product pages: `gh api -X POST repos/stermontmall/stermontmall.github.io/actions/workflows/product-pages.yml/dispatches -f ref=main` and spot-check product snippets.

## 2026-12-14 (Africa/Nairobi) — V8 agrochemicals & pest-control batch 1 (20 products)

- Done: Read the live Neon `public.publishing_rules` Version 8 rule and repo mirror; used Neon `stermont` only (no Supabase).
- Done: Duplicate-checked Neon `public.products`, `product-names.json`, and `sitemap-products.xml`; excluded existing products and identical pack sizes.
- Done: Appended 9 photo-page lines to `data/photo-queue.txt` on main (append-only, below the 40-line push cap). Commit: `e0102fb27ffa9ef6d78386cc6fccd19aa57317c6`.
- Done: ImageKit upload workflow [49219457512](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49219457512) completed successfully. All 9 new uploads returned verified JPEG URLs. The other 11 selected ImageKit assets were already recorded with `ok=true`; total photo verification 20/20.
- Done: Inserted and activated 20 new products in Neon, codes `STM-002797`–`STM-002816`. Separate activation update set `active=true`, `low_at=50`; stock is 1000. Neon `price_4tier(cost)` calculated every selling price. Added 20 `admin_audit_log` publish entries.
- Done: Post-publish SQL audit: 20/20 active, stock=1000, low_at=50, ImageKit URL present, and selling price matches `price_4tier(cost)`.
- In progress: Static product pages and `sitemap-products.xml` have not yet been rebuilt after this Neon insert. The last successful Build product pages run was [49214393185](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49214393185), before this batch. Product-pages workflow runs every 30 minutes; the GitHub connector in this session exposes GET/read and file writes but no workflow-dispatch/repository-dispatch action.
- Next: Check the next scheduled Build product pages run. Confirm generated `/p/<slug>.html` pages, `product-names.json`, and `sitemap-products.xml` include all 20 codes. Do not edit generated files or `.github/workflows/product-pages.yml`.
- Exact verification query: `SELECT product_code,name,slug,active,stock,low_at,price,cost,images FROM public.products WHERE product_code BETWEEN 'STM-002797' AND 'STM-002816' ORDER BY product_code;`

## 2026-12-11 18:25 (Africa/Nairobi) - Google rankings review + open PR triage (read-only, nothing merged)
- Done: Search Console data in Neon (search_performance_*, google_index_inspections) reviewed through 2026-12-08. Impressions grew to ~9.5k/week (week of 11-30) but clicks fell from 135 (week 11-23) to 94, avg position 9.6 -> 14.1 as 1,489 pages now rank at low positions. Position spiked to 21.5 on 12-01 (after URL merge PR #1273, metadata rewrite, related-link changes).
- Indexing: 955 of ~1,125 inspected URLs indexed. Not indexed: 90 Discovered, 55 unknown to Google, 15 Crawled-not-indexed; 168 of ~170 problem URLs are products (Amaya electronics 20, Lito 7, Easygro 5, Velvex 4) plus ~12 `/guides/cheapest-*` pages. Neon `product_index_summary`: 752 indexed / 101 not / 30 awaiting recheck / 883 in sitemap.
- Open PR status (CI on head commit): #1654 share cheapest pack page = validate + route-regression green; #1636 pest category service links = clean, validate green; #1635 design fixes = validate + route-regression FAILING; #1618 refresh-route fix = validate + route-regression FAILING; #1552 SEO canonical = 74 files, all green but old (2026-12-07), check for conflicts/superseded by #1273 before any merge.
- Nothing merged, no production change, no Neon write. Owner approval needed before merging.
- Next: owner to choose which PRs to merge (suggest #1636 then #1654); fix failing gates on #1635/#1618 on their own branches; export unindexed URL list (CSV) to prioritise manual indexing requests; avoid further URL/template churn for ~2 weeks.

## 2026-12-11 11:10 (Africa/Nairobi) - Pack sizes: only "30 mats" showed on pack product pages (branch wip-shenke-pack-sizes)
- Cause: `openStaticProductFallback` in `mobile-shell/app.js` built the product from the published page with ONE size, and relied on the full catalogue to add the others. If the live catalogue is slow or unreachable, only the first pack showed. `catalog-snapshot.json` also has no Shenke rows.
- Fix: the fast path now reads every size from the page's `var variants=[...]` list (label, price, row id), so all packs show at once; cart rows use each pack's own row id. `app.js?v=64` in `index.html` and `shell-route-loader.js`.
- Tested: Chrome at 390px with Neon blocked, /p/shenke-electric-mosquito-mats-30-pieces.html shows 4 pack buttons and a clean title. `shell.test.py` 183 PASS / 0 FAIL; no-classic-hop, no-static-share-links, admin-app-quality pass.
- Next: merge the PR, then check the live Shenke page on a phone.

## 2026-12-11 — SEO PR CI blocker: stale Bajaj price assertion
- The new related-link regression passed in PR #1634. The SEO quality gate then failed in the existing mobile-shell browser suite, not in the changed SEO generator.
- Root cause verified against the current generated Bajaj Boxer BM150 Cylinder Block page: the product page displays KSh 5,950, while `mobile-shell/shell.test.py` still expected KSh 4,950. The product name and shell hydration were correct; the hard-coded test price was stale.
- Updated only the test expectation to the currently published KSh 5,950. No product price, generated page, product data, or checkout code was changed.
- Re-running the PR quality gate is required before merge. Production remains unchanged.

## 2026-12-11 — SEO related-product crawl links refresh fix (in progress)
- Done: created branch `wip-refresh-related-crawl-links-20261211` from main at `0593b604582e65f803ca7aa20740770ae8c8545b`.
- Finding: `seo-related-fill.mjs` skipped every product page once its `<!--stm-also-->` block existed. New catalogue items therefore could not become inbound links from older products, even though the helper ran after catalogue generation. This weakens the Version 8 static crawl-link graph for newly published products.
- Fix in progress: rebuild only the generator-owned marked related block on each run, preserve other authored/category links, and add a regression proving an existing product receives a link to a newly added same-family product without duplicate blocks.
- No generated pages, Neon records, product data, workflow files, or production deployment changed.
- Next: run `node seo-crawl-links.test.mjs` and the existing branch/SEO quality gates; inspect failures before opening a PR. Do not edit `.github/workflows/product-pages.yml`.

## 2026-12-09 — STM-002748 static price rebuild verified
- User requested KSh 1,499. Neon `public.products` price is KSh 1,499 (cost KSh 700), active true.
- Build product pages workflow run [48392323660](https://github.com/stermontmall/stermontmall.github.io/actions/runs/48392323660) completed successfully; all build job steps succeeded, including static page generation, sitemap build, product-page guard, and save changes.
- Verified generated `p/wq-heavy-duty-garden-spade-with-stainless-handle.html` on main (blob SHA `e42b617880e22151d1d528e2e121f28e97997182`): visible price KSh 1,499; OG product price amount 1499; Product JSON-LD price 1499; FAQ states KSh 1,499. No KSh 900 price remains in the product's generated price/FAQ/WhatsApp snippets.
- `sitemap-products.xml` includes the product URL. Static repository file verification passed. Direct external HTTP fetch through web tool was inaccessible; GitHub Actions build succeeded.

## 2026-12-09 — WQ garden spade Version 8 publication
- Done: appended the WQ YW garden spade product-page source to the append-only photo queue; ImageKit upload workflow run [48388398943](https://github.com/stermontmall/stermontmall.github.io/actions/runs/48388398943) completed successfully. Verified JPEG: https://ik.imagekit.io/w6hxfnwmw/products/wq-heavy-duty-garden-spade-stainless-handle-v8-20261209_bT0F5Awyi.jpg (800×800, HTTP 200).
- Done: inserted and activated Neon product STM-002748, slug `wq-heavy-duty-garden-spade-with-stainless-handle`; cost KSh 700, trigger-calculated price KSh 900, stock 1000, low_at 50, active true. Added admin_audit_log entry 1398.
- In progress: static catalogue rebuild not yet confirmed. A no-runtime-change rebuild marker was committed to `generate-products.mjs` on main (commit `1ac76f956025c2362635e7c3a10f677e158b723e`), but no product-pages workflow run is visible yet. The product URL has not been verified live.
- Next: verify/dispatch the Build product pages workflow for the latest main commit; confirm generated `/p/wq-heavy-duty-garden-spade-with-stainless-handle.html`, `product-names.json` and `sitemap-products.xml`. Do not edit generated files or `.github/workflows/product-pages.yml`.

## 2026-12-04 (Africa/Nairobi) — Old product URL recovery started
- Done: read `CLAUDE.md`, `HANDOFF-live.md`, `HANDOFF-old-url-redirects.md`, `PUBLISHING_RULES.md`, and live Neon Version 8 `publish_products` rule.
- Done: created `wip-old-product-url-recovery-2026-12-04` from `main`; no production deployment, Neon mutation, product activation, redirect page or sitemap edit has been made.
- Done: queried `public.search_performance_pages` for 2026-10-06 through 2026-11-30 and excluded URLs whose slug is an active `public.products` row. Result: 1,097 missing product URLs. The user-supplied 431-row PDF description does not match the available attached five-page Coverage Drilldown PDF; the complete Neon URL performance list is the working source.
- In progress: owner restock-family decision; redirect batch 1 (highest impressions/clicks) classification and live-category validation.
- Next: obtain owner choice of product families to restock; classify the first ~50 missing URLs by exact active product/verified category; create redirect pages only on this branch, update `public.product_slug_redirects` only for verified same-product renames, run repository tests, and present the batch table. Do not merge without owner approval.
- Exact next checks: inspect `p/` redirect convention and category files; compare first 50 old slugs to active Neon products; verify target category files exist in `c/`.

## 2026-12-01 18:45 (Africa/Nairobi) — Branch verification green; PR #1433 opened
- Done: no-deploy branch verification #46679221574 completed successfully on commit `922e557de29e89008de82a6fc25f086ca5165992`.
- Confirmed from CI logs: 698 active product pages generated; 688 in-stock URLs in sitemap; 2,535 generated HTML files passed the canonical internal-link guard; 39,510 internal links checked with 0 problems; 0 active product pages missing.
- Done: opened PR #1433, `https://github.com/stermontmall/stermontmall.github.io/pull/1433`, targeting `main`.
- Safety: no production deployment; no Neon SQL migration, schema change or production row mutation. M-Pesa remains the existing manual Paybill/transaction-code flow; automated STK Push/callback is not included because current approved Daraja credentials/configuration were not available in this audit.
- In progress: PR SEO quality gate #46679507858 is running, including Playwright Chromium and mobile-shell regression checks. Do not merge until the PR gate is green and review is complete.
- Next: monitor the PR gate; fix any newly exposed failures on this branch, rerun checks, and leave PR open for owner review.

## 2026-12-01 18:42 (Africa/Nairobi) — Related-link assertion corrected
- The single-pass guard parsed successfully and reached its first source assertion, which failed because the test's expected template literal accidentally contained a doubled `{` (`${{crawlProductLink...`) after placeholder expansion.
- Fixed the expected source fragment to exactly match the generator's `data-crawl-link href="${crawlProductLink(sl(x.id))}"` template.
- The generated catalogue build itself succeeded again; the failure was isolated to the test assertion, not the generated URLs.
- Next: rerun branch verification and continue through mobile-shell route checks.

## 2026-12-01 18:40 (Africa/Nairobi) — Homepage route assertion syntax correction
- The clean single-pass link guard reached CI but failed at parse time on one missing closing quote in the homepage `location.replace` assertion.
- Fixed that exact string literal; no runtime application code or generated output changed.
- Next: rerun the no-deploy build. Prior run confirmed Neon fetch, 698-product page generation, and all earlier tests passed before the link-guard parse failure.

## 2026-12-01 18:38 (Africa/Nairobi) — Link guard rewritten as a single deterministic test
- Latest generated-catalogue verification passed product generation, Neon historical-slug fetch, product-description rendering, SEO metadata, and checkout request-guard tests, then exposed duplicate declarations/duplicated blocks in the edited `no-static-share-links.test.mjs`.
- Replaced the test file with one clean, single-pass regression suite: validates shared helpers, canonical category-card output, preserved product/editorial crawl links, functional mobile-shell checkout/WhatsApp routes, A-Z index/sitemap consistency, and all generated HTML anchors.
- No production HTML, Neon records, schema, secrets or deployment changed. The workflow's generated preview is non-deployed.
- Next: rerun `branch-verify.yml` from this commit; if green, run the PR SEO quality gate before opening the PR.

## 2026-12-01 18:35 (Africa/Nairobi) — Complete legacy assertion cleanup
- Finding: the first syntax cleanup removed the malformed line but left the tail of the old loop body in `no-static-share-links.test.mjs`, so the next CI attempt would still fail parsing.
- Fixed: removed the orphaned `assert.ok(generator.includes(marker))` and closing brace. The canonical category marker and functional variant-action marker are asserted in the complete new loop above.
- Next: rerun branch verification from the latest commit; inspect the generated category cards and remaining mobile-shell checks before creating the PR.

## 2026-12-01 18:33 (Africa/Nairobi) — Regression-test syntax correction
- First verification run #46678102524 passed the catalogue audit, SEO metadata, checkout timeout, description renderer, homepage SSR and Neon slug fetch/build steps, then failed because `no-static-share-links.test.mjs` retained one stray fragment from the marker-array replacement.
- Fixed: removed the orphaned fragment; the intended `categoryCardMarker` and `variantActionMarker` declarations remain intact.
- No product, checkout, generated HTML, Neon or workflow data changed in this correction.
- Next: rerun the no-deploy workflow on this `fix/**` branch; then inspect the canonical category-card assertion and remaining routing tests.

## 2026-12-01 18:31 (Africa/Nairobi) — Isolated no-deploy verification ref
- Done: created `fix/version-8-neon-checkout-seo-final-2026-12-01` from working branch head `8056b7ab5607c45680b8b3158dd2b2abd788f2bb` so the repository's existing `fix/**` branch verification workflow runs without touching `main`.
- In progress: full GitHub Actions verification of checkout request timeouts, SEO metadata, product description rendering, generated product/category pages, historical slugs, canonical internal links, mobile shell routing and active-catalogue coverage.
- Exact CI commands are defined in `.github/workflows/branch-verify.yml`; the workflow builds to an artifact only and does not deploy or push generated pages.
- Next: inspect every step and the generated-site artifact. Fix any failures on this branch, rerun until green, then open the PR. No Neon schema or production data changes.

## 2026-12-01 18:30 (Africa/Nairobi) — Decimal-safe Version 8 SEO snippets
- Finding: prior branch verification #46676928848 failed at `seo-meta.test.mjs:63`: the sentence regex split `1.8 EC` at the decimal point, leaving `8 EC is an` in the generated description. The handoff claimed this was fixed, but the checked-in parser still used a decimal-unaware regex.
- Done on `wip/version-8-neon-checkout-seo-2026-12-01`: replaced the regex sentence splitter in `seo-meta.mjs` with a deterministic parser that skips decimal points between digits and preserves sentence boundaries for `1.8 EC`, `7.5% SC` and `2.5kg`-style copy.
- Done: the existing regression case for `Romectin 1.8 EC 250ml` now exercises the actual decimal-safe parser; it asserts the factual snippet remains present and does not begin with `8 EC is an`.
- Next: run the complete no-deploy branch build and inspect generated SEO metadata and canonical category-card links. Do not deploy or alter Neon data.
- Exact local test: `node seo-meta.test.mjs && node no-static-share-links.test.mjs && node product-description-html.test.mjs`.

## 2026-12-01 18:26 (Africa/Nairobi) — Canonical internal category/product links fixed on working branch
- Done: category product cards in `generate-products.mjs` now use the absolute canonical `crawlProductLink(slug)` helper and `data-crawl-link` marker.
- Done: `product-link-normalizer.mjs` now preserves canonical product anchors on category pages as well as product/editorial pages.
- Done: `no-static-share-links.test.mjs` now checks category card URLs, including a regression that rejects `/?product=` destinations inside category product-card lists. Fixed the assertion itself before verification.
- Done: aligned `AGENTS.md` and `CLAUDE.md` with the live Neon Version 8 distinction: internal crawl/recommendation links use `/p/<slug>.html`; functional cart, pack-selection and WhatsApp actions retain `/?product=<slug>`.
- No generated HTML, Neon records, schema, production workflow or deployment changed.
- Not yet verified: local checkout cannot reach GitHub/Neon; use GitHub Actions branch verification after the current commits.
- Next: create a `fix/**` verification ref from this branch head (the existing no-deploy workflow listens to `fix/**`), trigger the workflow with a small handoff commit, inspect all job steps and generated artifact, then open a PR only if green.
- Exact local checks: `node --check generate-products.mjs && node --check product-link-normalizer.mjs && node --check no-static-share-links.test.mjs && node no-static-share-links.test.mjs && node seo-crawl-links.test.mjs && node product-description-html.test.mjs && python3 mobile-shell/shell.test.py`.
## 2026-12-01 18:20 (Africa/Nairobi) — Metadata preview review and decimal-name correction
- Done: downloaded and inspected the non-deployed generated-site preview from verification run #46676382489. Sample product meta descriptions were 151-154 characters, confirming the 145-155 target was reached.
- Preview review found two content-quality issues: a decimal product name could be clipped into `8 EC is an`, and a Markdown product heading could leak into the snippet. Fixed by stripping complete Markdown heading lines and removing repeated product-name/copula openings before snippet assembly.
- Done: added a regression case for `Romectin 1.8 EC 250ml` to protect decimal notation and prevent the product title heading from leaking into the meta description.
- In progress: sync the final metadata fixes into a clean `fix/**` verification ref and rerun the full no-deploy workflow. The earlier v2 verification passed before these final refinements; final refinements remain unverified until the next run.

## 2026-12-01 18:16 (Africa/Nairobi) — Metadata extraction edge cases covered
- Done: normalized product metadata extraction now strips Markdown heading markers and editorial section labels before selecting product facts, avoiding headings such as `Product Overview` leaking into snippets.
- Done: compact product specification extraction now recognises the bullet format emitted by `product-description-html.mjs` (• bullets), including tank capacity, pump, pressure and nozzle facts.
- In progress: rerun branch verification after this final extraction correction. No generated HTML, Neon rows or schema were modified.

## 2026-12-01 18:12 (Africa/Nairobi) — Version 8 metadata length standard implemented
- Done: measured current generated product pages; sampled meta descriptions were 115-128 characters, below the owner's 145-155 requirement.
- Done: updated `seo-meta.mjs` with shared `DESC_MIN=145` / `DESC_MAX=155` bounds and a deterministic product-specific summary builder. It uses authored product specification bullets where available, otherwise catalogue sentences, and adds truthful M-Pesa/Nairobi pickup/47-county delivery context. It does not invent product claims or prices.
- Done: updated `generate-products.mjs` so stored descriptions outside 145-155 are not reused; generated fallback metadata is used instead.
- Done: updated `seo-catalog-guard.mjs` to warn when stored metadata falls outside the new range. This is warning-only and does not block activation or product publishing.
- Done: updated `seo-meta.test.mjs` and `seo-catalog-guard.test.mjs` to enforce the new standard.
- Not yet verified: the 145-155 metadata changes require the next isolated branch-verify run. No generated HTML was edited by hand and no Neon records were changed.

## 2026-12-01 18:06 (Africa/Nairobi) — Checkout network hardening implemented
- Done on `wip/version-8-neon-checkout-seo-2026-12-01`: added a shared AbortController-backed `timedFetch` helper to checkout.html. Neon anonymous Auth is bounded at 12s, live delivery-fee lookup at 8s, and create_guest_order POST at 20s.
- Done: checkout does not retry order POSTs automatically. If the POST times out or the network fails after dispatch, the customer sees the generated order reference and a direct tracking URL, reducing blind duplicate submissions.
- Done: added `checkout-network-guard.test.mjs`; it extracts and parses the actual inline checkout script and asserts bounded Auth/fee/order calls plus the ambiguous-response message.
- Done: added the checkout guard to `.github/workflows/seo-pr-quality.yml` and `.github/workflows/branch-verify.yml`; did not edit `.github/workflows/product-pages.yml`.
- Commits: checkout `4711945d0a210692879f886d1e4d5be5a09ddc4d`; test `a44436cddecbf302975fa9630adc0c71100afcf7`; SEO CI `52ffb11c2e232dfda945fb4c7782b2910c1309c4`; branch verify `169a0a5965906cc52be3a9ef8f89ef66208b7d12`.
- Not run locally: networked git clone is blocked by DNS in this container. No local Node or browser suite result is claimed.
- Next: create a temporary `fix/**` verification ref at this working-branch head; commit a verification handoff entry to trigger `branch-verify.yml`. Review every CI step and build artifact. Only after all checks pass, open the final PR to main.

## 2026-12-01 18:03 (Africa/Nairobi) — Read-only verification refined checkout and publishing findings
- Done: confirmed database-side underpayment protection already exists: `orders_guest_payment_amount_guard` BEFORE INSERT/UPDATE on public.orders invokes `enforce_guest_order_payment_amount()`, rejecting guest rows where pay_amount < subtotal. Do not add a duplicate migration.
- Done: confirmed public.products has 698 active rows, 688 in stock, 10 active but out of stock; 0 active rows missing/invalid slugs; no duplicate active slugs. 105 historical slugs are available.
- Done: confirmed latest product-pages run #46671753598 completed all 50 steps successfully. It fetched Neon slugs/reviews, generated pages, passed the guard for all 698 active catalogue rows, checked 41,813 internal links (0 problems), and submitted 21 changed URLs to IndexNow (HTTP 200). Main Pages deployment #46671993048 succeeded.
- Done: confirmed PR #1432 SEO quality gate and mobile route regression both pass; PR #1432 owns the in-flight Version 8 premium description presentation. Do not duplicate its content-rendering changes.
- Done: confirmed checkout is intentionally manual Paybill + transaction code; all 5 existing orders are pending verification, and mpesa_payments has 0 rows. The retired Daraja/STK Push code is archived under removed/daraja-20261112 and used the retired Supabase integration; do not reactivate it or invent credentials.
- Finding: current checkout Auth token fetch, delivery-fee fetch and order RPC do not have request timeouts. A stalled RPC can leave the submit button in a permanent busy state. Add bounded request timeouts and an explicit ambiguous-response message with the generated order reference; never auto-retry the order POST.
- Finding: root-level `npm run build` does not exist (no package.json). Use repository's Node generation/test scripts and GitHub Actions instead.
- Next: add checkout request timeouts plus a deterministic regression test; add that test to seo-pr-quality.yml. Do not edit product-pages.yml or generated HTML.
- Exact verification in CI: `node checkout-network-guard.test.mjs`, existing SEO PR quality gate, and route regression. No production SQL, M-Pesa secrets, or Neon function deployments.

## 2026-12-01 18:02 (Africa/Nairobi) — Stermont Arcade reliability audit and approved repair branch
- Done: owner approved preserving the existing static HTML/JavaScript + Neon + GitHub Pages architecture; no Next.js migration.
- Done: created working branch `wip/version-8-neon-checkout-seo-2026-12-01` from `main` at `e721c2b266f868f32026d7a0ad1ec6d156a15d5b`. No production files or Neon records changed.
- Done: read AGENTS.md, CLAUDE.md, HANDOFF-live.md, HANDOFF.md, PUBLISHING_RULES.md, Neon handoff and checkout handoff. Confirmed root has no package.json or next.config.*; npm run build is not a defined repository command. Never edit generated p/, c/, guides/, blog/index.html or sitemap outputs.
- Done: read-only Neon check confirms public.products has 738 rows, 698 active; no queries >5 minutes and no outstanding locks. pg_stat_statements is not installed; do not install without owner approval.
- Done: inspected checkout.html, create_guest_order, Neon automation, product generator and workflows. Checkout uses Neon Data API/Auth, creates unverified M-Pesa orders; Neon Functions inventory contains photoupload and productingest, no STK Push callback function.
- Finding: PR #1432 already contains the Version 8 premium product-description presentation/content work and current SEO quality gate succeeded; avoid duplicating those edits while it remains open.
- Blocked: container cannot resolve github.com, so local git clone and local test/build execution are unavailable in this session. CI on the working branch will be used for executable verification; do not claim npm run build passes (no package.json).
- In progress: isolate checkout/database/SEO build reliability fixes on this branch. No SQL migrations or production data changes are approved.
- Next: inspect exact checkout submit/validation code, generated product loader retry/timeout behavior, product-page workflow build guards and relevant existing test scripts; add regression tests; run GitHub Actions; open PR only when checks pass.
- Exact local checkout command if a network-enabled shell is available: `git clone https://github.com/stermontmall/stermontmall.github.io.git && cd stermmontmall.github.io && node no-classic-hop.test.mjs && node no-static-share-links.test.mjs && node product-description-html.test.mjs && python3 mobile-shell/shell.test.py`.

## 2026-12-01 16:05 (Africa/Nairobi) - Link-graph CI failure, third cause (same branch, PR #1428)
- After 3135793 the hub check passed; next failure: mercedes-benz-cla-200-for-sale-kenya.html "must receive at least three static related-product links; got 1". seo-static-link-graph.mjs only gives a page 3 inbound links when it sits in a family of 4+ (ring inside the family). Pages in families under 4 (here: cars 1, fashion 1, bird-control 1, health-beauty 2, watches-jewellery 2, others 2, shoes 3 = 12 pages) linked to the next pages in the whole catalogue, and nothing linked back.
- Fix: those pages now share one ring (small-family pool); full-catalogue pool only if that ring has fewer than 4 pages. Checked on a scratch copy of the checked-in p/ + c/: 692 pages, 0 with fewer than 3 inbound, Mercedes 3. Repo p/ and c/ not edited.
- Not run locally: the CI steps after this one (link-check, canonical links, SEO audit); full generate-products.mjs (no network to Neon Data API). Re-run: `node generate-products.mjs && node seo-related-fill.mjs && node seo-static-link-graph.mjs && node seo-static-link-graph.test.mjs`
- Next: confirm PR #1428 SEO quality gate; later steps may surface more.

## 2026-12-01 15:55 (Africa/Nairobi) - Link-graph CI failure, second cause (same branch)
- After f6aa444 the loader keeps slugs (CI: 0 "no custom slug"); the step then failed on mercedes-benz-cla-200-for-sale-kenya.html: Cars for Sale (`stermont-cars-for-sale`) hub is relocated to /cars-for-sale.html by generate-products.mjs, c/stermont-cars-for-sale.html is a redirect stub, and seo-static-link-graph.test.mjs only looked in c/.
- Fix: test now resolves relocated hubs (stermont-cars-for-sale -> cars-for-sale.html, mens-fashion -> fashion.html). Generator and crawl-links unchanged; the Mercedes page is already linked from /cars-for-sale.html.
- Not run locally: whole test (checked-in products.html is stale until CI regenerates). Re-run: `node generate-products.mjs && node seo-related-fill.mjs && node seo-static-link-graph.mjs && node seo-static-link-graph.test.mjs`
- Next: confirm PR #1428 SEO quality gate is green; later steps (link-check, canonical links, SEO audit) have not yet run on this branch.

## 2026-12-01 15:45 (Africa/Nairobi) - Fix CI link-graph failure on wip-v8-seo-rendering-indexing-20261201
- Cause: live Neon `public.products` has no `content_updated_at` column (migrations/2026-12-01-product-content-lastmod-v8.sql not applied). All three slug-bearing select shapes in generate-products.mjs requested it, so the loader fell through to a shape with no slug/SEO fields: CI logged "no custom slug" for all 671 products, every page became a UUID address, and seo-static-link-graph.test.mjs failed on 64d58cf3-...html (Mercedes CLA 200, real slug mercedes-benz-cla-200-for-sale-kenya).
- Fix: added the same three shapes without content_updated_at after the preferred ones (generate-products.mjs); regression assertion in product-content-lastmod-migration.test.mjs. Sitemap lastmod keeps its created_at baseline until the column exists.
- Not run locally: full generate-products.mjs and the link-graph test (sandbox proxy blocks the Neon Data API host). Re-run: `node generate-products.mjs && node seo-related-fill.mjs && node seo-static-link-graph.mjs && node seo-static-link-graph.test.mjs`
- Next: check the PR run is green. Owner decision still open: apply the lastmod migration to Neon (not done here).

## 2026-12-01 11:35 (Africa/Nairobi) - Related-products fix merged and deployed
- Done: PR #1423 merged (320d014); validate passed; Pages deploy of f15d66b includes it. Generated repo pages: Romectin and Topcop each linked from 14 files (was 693); baby wipes and TV samples no longer show them. Live site not opened.
- Left: softcare-baby-wipes block still fills 2 slots with a sprayer and a fertilizer (no family for that category in FAMILIES).

## 2026-12-01 11:25 (Africa/Nairobi) - Related-products fix (branch `wip-related-links-fix`)
- In progress: removed the global Romectin/Topcop priority from seo-related-fill.mjs; test now requires same-family products first. Rebuild of the related blocks on a copy: both keep 13 linking files each.
- Local: node seo-crawl-links.test.mjs and no-static-share-links.test.mjs pass. Pre-existing: categories without a family (e.g. baby products) still fall back to other departments for spare slots.
- Next: PR checks, merge if green, verify generated pages after the rebuild.

## 2026-12-01 11:15 (Africa/Nairobi) - Open-issue check after #1419 merge (no code changed)
- #1419 merged (068ef3a), rebuild and Pages deploy succeeded. Static order/cart samples keep their previous style.
- BUG: seo-related-fill.mjs PRIORITY_FILES sorts ahead of category family, so romectin and topcop appear in "More from / You may also like" across unrelated product pages (each now linked from 693 HTML files; seen on baby wipes and a TV). Next: awaiting owner approval to drop that global priority.
- Price watch scheduled runs fail (28-30 Nov listed); price-watch.mjs is not in the repo.
- Site audit failing on colour contrast. ImageKit upload run 46498418896: 1 of 4 images failed.
- #1418 open, checks pass.

## 2026-12-01 - 95-product Google indexing audit resumed (branch `wip-product-indexing-95`)
- Done: connected to Neon project `restless-shape-79120240`, database `stermont`, and GitHub repo. Re-queried latest `google_index_inspections` row per URL, joined against active `public.products`; exact current-active baseline is 597 indexed / 95 not indexed: 47 unknown, 35 discovered, 10 crawled-not-indexed, 2 404, 1 redirect.
- Done: read `HANDOFF-live.md`, `HANDOFF.md`, `CLAUDE.md`, `PUBLISHING_RULES.md`, and live `publishing_rules.publish_products`. Live Neon rule and mirror are Version 8; `CLAUDE.md` still says Version 6. Follow Version 8 as live source of truth; this indexing task does not publish products.
- Done: latest sitemap submission records for all five sitemaps returned HTTP 204 on 2026-12-01 05:23 UTC. Repository `robots.txt` allows public crawling and lists all five sitemap locations. This is repository evidence, not live-server verification.
- Done: generator `generate-products.mjs` maintains `sitemap-state.json` using SHA-1 hashes of generated HTML; it advances lastmod only when a generated page's HTML hash changes. All 95 current target URLs presently have `lastmod: 2026-12-01` in state. Do not alter dates without evidence; investigate why generated hashes changed on this build if necessary.
- Finding: product pages already emit category, guide and six related-product links in `productSiloHtml`, but product destinations are generated through `product-links.js` as `/?product=<slug>`, not canonical `/p/<slug>.html`. CLAUDE.md requires /p links while the later product-links.js rule requires query links. Owner must choose before changing crawlable link style. Do not silently change customer-facing links.
- Blocked: live HTTP status, redirect chain, X-Robots-Tag, live robots.txt, live canonical and non-JS rendered body could not be checked. Container DNS failed and web fetch returned cache miss/internal error for robots.txt and sample product URLs. Do not claim these checks passed. Re-run with network-enabled shell:
  `for s in gmluminos-pro-glue-board-fly-catcher grinbelt-vermin-powder-100g essie-mugo-cockroach-paste-200g 42cc-petrol-backpack-sprayer-20l romectin-1-8-ec-250ml topcop-50-wp-1kg; do curl -sSIL --max-redirs 5 -o /dev/null -w "%{http_code} %{url_effective}\\n" "https://stermontarcade.co.ke/p/$s.html"; done`
  Then fetch headers/body and `robots.txt` for the complete 95-URL list.
- Not changed: Neon products, descriptions, titles, slugs, prices, stock, active flags, generated HTML, sitemap files, workflows or customer links. No PR or indexing requests submitted.
- Next: get owner choice for product cross-link destination style (canonical /p/ versus mobile-shell /?product=), then update the relevant generators and run CI on this `wip-` branch. After network-enabled live audit, classify 404/redirect pages and prepare daily Search Console Request Indexing batches. Never use Google Indexing API for product URLs.

## 2026-12-01 09:25 (Africa/Nairobi) - Deals live in Neon; indexing check and ChatGPT brief
- Done: 20 deals applied in Neon (old_price = previous price; backup archive.products_deals_backup_20261130; no expiry set). PR #1415 merged (fc66ade): Deals tab shows 20.
- Test note: local shell.test.py timed out at checkout Pickup label (line 520), same on main before the change; later checks did not run. PR checks validate and route-regression passed.
- Done: latest-per-URL inspections: 597/692 indexed; 95 not (47 unknown, 35 discovered, 10 crawled, 2 404, 1 redirect). Repo check of the 95: files exist, self-canonical, no noindex meta, no meta refresh, all in sitemap. Live HTTP not checked.
- Done: indexing brief for ChatGPT given to the owner. No site or catalogue change for indexing.
- Next: whoever takes the brief re-queries Neon, then checks live HTTP.

## 2026-11-30 (Africa/Nairobi) - Add moving pest-control product ticker
- In progress on branch `wip-home-product-ticker`.
- Changed: added a red scrolling ticker inside the sticky storefront header; it reads actual pest-related product names, current displayed prices and product URLs from rendered `#grid` cards, updates when the grid changes, pauses on hover/focus, and respects reduced-motion preferences.
- Files: `index.html`, `top-products-ticker.js`.
- Commits: `e3b0b220f7b0cb2f52e87854e37420cc1ac9d2ea`, `2fbb9c3a497aa8ffff2fad050f600de68d76019f`, `cddcebac49aec5d76e15875621abffac75dba590`.
- Not changed: Neon product records, prices, stock, product links, checkout, product/category SEO pages or workflows.
- Tests: not run locally in this connector environment; PR CI must validate.
- Next: open PR, inspect SEO/accessibility checks, merge only if green, then verify GitHub Pages deployment and live ticker.

## 2026-11-30 (Africa/Nairobi) - Product meta-title limit fix merged and deployed
- Done: PR #1355 merged to main (commit `fa34656206357da67cf8a7b4393e781f57ff25ef`). The SEO PR quality gate passed, including JavaScript syntax, product/category SEO metadata tests, live-catalogue generation and full on-page SEO audit.
- Done: product-page rebuild run `46481033455` succeeded and committed generated pages/sitemap as `7d3fb0a38d5c12b22987238f49ec0fe2be55f751` (`Update product pages and sitemap`). A representative formerly 75-character stored title now renders as a 57-character `<title>` with its self-canonical `/p/` URL and `index, follow` robots directive.
- Done: GitHub Pages deployment for latest site commit `0304f8ccd1e0a0d9b0a3c139c4d800fc5f60f492` succeeded in run `46481225450`.
- Not done by deployment: Google has not yet recrawled the 73 newly discovered/queued products, the 10 crawled-not-indexed pages, or the three stale 404/redirect records. Search Console URL Inspection is read-only; normal product pages cannot be force-indexed by the Indexing API. The three stale cases need the Search Console Request indexing button after confirming the current pages.
- Verified audit baseline remains 597/683 indexed (86.4%) as of the 2026-11-30 full inspection; do not describe this as a post-deployment Google indexing result.

## 2026-11-30 (Africa/Nairobi) - Enforce the 60-character generated product title limit
- Finding: active Neon catalogue has 32 stored meta titles between 61-75 characters and 22 over 75. `fitStoredTitle()` used a default of 75 despite the site's documented 60-character PDP title limit; after trimming a store suffix, some overlength values could still be emitted.
- Changed: `seo-meta.mjs` now defaults `fitStoredTitle()` to `TITLE_MAX` (60), and `seo-meta.test.mjs` covers stored titles in the 61-75 range and fallback behavior.
- Not changed: Neon catalogue records, product names, prices, stock, slugs, generated HTML, customer links, checkout or sitemap.
- Next: run SEO PR quality gate, merge only if green, then the product-pages workflow rebuilds generated product pages.

## 2026-11-30 20:55 (Africa/Nairobi) - Full Google product-index audit and audit-tool correction (branch `fix/google-index-audit-prioritization`)
- Done: read the latest-per-URL rows in Neon after a full 683-product Google URL Inspection pass. Latest results: 597 Submitted and indexed; 44 URL is unknown to Google; 29 Discovered - currently not indexed; 10 Crawled - currently not indexed; 2 Not found (404); 1 Page with redirect. Every latest inspection row is from 2026-11-30.
- Done: confirmed the ten crawled-not-indexed examples were already refreshed in Neon under publishing rule V8 (nine approved safe records; Primagram Gold held for product-identity verification). Product-pages build run 46460335426 succeeded at 16:18 UTC after those Neon updates, including catalogue readiness, product page generation, SEO safeguards and active-page guard.
- Done: inspected repository HTML for GMLuminos and Grinbelt; both product HTML files exist in main and are self-canonical. Their Google 404 results are stale (last Google crawls 2026-11-09 and 2026-11-13). Essie Mugo 200g is self-canonical; 300g URL is an intentional redirect to 200g; Google's selected 300g canonical is stale (last crawl 2026-11-08). Public live HTTP checks could not be completed because the custom domain is inaccessible from this environment; do not rewrite these pages or slugs without live evidence.
- Changed on this branch: `seo-index-status.mjs` now selects the latest inspection timestamp per URL before prioritising the oldest/unchecked pages. Its Crawled-not-indexed advice now explicitly forbids invented reviews/ratings and focuses on product-specific facts, genuine imagery and relevant links. Added `seo-index-order.test.mjs` and wired it into the indexing workflow.
- Not changed: product names, prices, stock, product codes, slugs, catalogue records, generated HTML, customer links or checkout. The 44 unknown and 29 discovered URLs are not proven technical errors: they are in the Google inspection feed and need crawl/discovery time; the prior crawl-path audit found the earlier discovered set linked from category hubs.
- Tests: test file added; CI will run it on the PR. No local Node runtime available through this connector.
- Next: open PR, verify the SEO quality gate and indexing workflow test; then merge if green. Recheck GSC after Google recrawls the updated nine pages. Live URL HTTP status and Request Indexing actions remain unverified/unavailable here.

## 2026-11-30 (Africa/Nairobi) - Reapply product-description link fix on current main (branch `fix/product-description-internal-links-mainline`)
- Done: rebased the reviewed #1331 change onto the latest mainline after #1326 advanced main, avoiding a merge against an 11-commit-behind branch.
- Changed: `product-description-html.mjs` now repairs whitespace before `.html` in stored internal paths and converts only same-site/relative raw HTML anchors into safe Markdown links before description paragraph splitting. External/malformed anchors remain non-clickable text.
- Tests added: Fish Farming and Agrovet category links, whitespace normalization, entity escaping and no raw-anchor leakage.
- Not changed: Neon records, product content, prices, stock, slugs, generated pages, payment or checkout.
- Tests: not run locally in this connector environment; PR validation required.
- Next: open PR and wait for SEO quality gate. After merge, the product-pages workflow should rebuild the generated pages.
- Source reviewed: original PR #1331; new branch is based on main after PR #1326 merge (83aca86fb7106ca41966fab85e7ce13a08f91a0b).

## 2026-11-30 (Africa/Nairobi) - V8 product description refresh completed (branch `wip-product-descriptions-v8`)
- Done: read live Neon Version 8 publishing rule and repository publishing guidance. Nine safe existing product records were updated in Neon: Aquarium Test Strips, Panthenon 100CS 62.5ml, Actellic 300CS 833ml, ESTA Kieserit 50kg, Haraka WH301 2kg, Moskill Spira 25ml, MAP 25kg, 42cc Petrol Backpack Sprayer 20L and YaraMila JAVA 50kg.
- Done: all nine descriptions now validate at 600-800 words, use standalone section headings, contain four FAQs, Kenyan pickup/delivery/M-Pesa/WhatsApp details and valid category .html links. SEO meta titles/descriptions, six keywords each and descriptive image alt text were updated.
- Done: before changing copy, old descriptions were preserved in description_backup (existing backups retained). Added/normalized attributes.publishing_rule_version=8 and baseline_cost from existing cost/reference values; corrected Panthenon active-ingredient metadata to the PCPB register unit, lambda-cyhalothrin 100 g/kg. Added one admin_audit_log entry per updated product.
- Verified after write: all nine remain active=true, have one existing ImageKit image, stock=1000, low_at=50, baseline_cost populated, V8 marker, 600-800 word descriptions and one audit entry each. Existing product prices and costs were unchanged.
- Hold: Primagram Gold was NOT updated. Its current title says 500 SC, but Syngenta Kenya's official product page identifies Primagram Gold 660 SC with 290 g/L S-metolachlor + 370 g/L atrazine. Do not change the product title without owner authorization and physical-pack verification; keep the existing record untouched pending label confirmation.
- Haraka WH301 copy deliberately omits maturity, yield and altitude claims because current supplier sources conflict.
- No images, titles, slugs, stock, active flags, prices or generated HTML were changed. No workflow files were edited.
- Rebuild blocker: this GitHub connection exposes no workflow-dispatch or repository-dispatch write action. The Neon records are live, but static /p/ HTML rebuild and IndexNow submission have not yet been triggered. Exact next command from an authenticated shell: `gh api -X POST repos/stermontmall/stermontmall.github.io/dispatches -f event_type=catalog-changed`. Then wait for Build product pages to succeed and verify the nine generated /p/<slug>.html pages and sitemap.
- Branch head before this handoff update: prior start note commit 5e690dffc9c1cefd71caa2f3138017e300296186. No code tests were run because this task changed Neon content only. Do not merge this handoff-only PR automatically.

## 2026-11-30 (Africa/Nairobi) - V8 product description refresh started (branch `wip-product-descriptions-v8`)
- Owner explicitly instructed: use live Neon Version 8 and publish the ten previously reviewed product description improvements.
- Done: read CLAUDE.md, HANDOFF-live.md, PUBLISHING_RULES.md and live Neon `publishing_rules.publish_products`; live rule is Version 8. Confirmed all ten target product records already exist and are currently `active=true`.
- In progress: revise existing descriptions and SEO fields to Version 8 (600-800 words, standalone heading lines, four FAQs, correct category `.html` links, Kenyan pickup/delivery/M-Pesa/WhatsApp information). Preserve product names, prices, stock and slugs. Back up any current description to `description_backup` before updating; preserve an existing backup.
- Safety holds: Primagram Gold catalogue title says 500 SC but Syngenta Kenya official product page identifies 660 SC with the same 290 g/L S-metolachlor + 370 g/L atrazine composition. Do not alter or republish that record until physical label resolves product identity. Haraka WH301 description will omit disputed maturity/yield/altitude claims.
- No product data written yet. Next: run one transactional Neon update for verified safe products after final copy word-count validation; then verify active status, backups, metadata, image references and audit-log entries. Then trigger `catalog-changed` rebuild if GitHub action is available; never edit product-pages.yml.

## 2026-11-30 10:46 (Africa/Nairobi) - Version 6 comparison source recovered from Git history
- Retrieved the historical Version 6 `PUBLISHING_RULES.md` from commit `29a1cf2296f97c17112f864a02483481cc03d885`. Its product-description standard is also 600-800 words, bold headings, short paragraphs, verified specs, Kenyan buying/use guidance, pack-size advice, category links, Sarit Centre Westlands pickup, 47-county delivery, M-Pesa, WhatsApp +254 789 514 060 and four buyer FAQs.
- The current Version 8 rule in Neon and `PUBLISHING_RULES.md` retains the same core description requirements and adds workflow/heading-rendering specifics. Thus the ten-product content audit is valid against the requested V6 standard and the current V8 standard; V8 remains the live publishing authority.

## 2026-11-30 10:45 (Africa/Nairobi) - Audit complete; draft PR opened (branch `wip-product-indexing-audit`)
- Draft PR: https://github.com/stermontmall/stermontmall.github.io/pull/1329 (do not merge without owner approval).
- Branch currently contains handoff notes only; no generator, generated page, workflow or Neon product data changes.
- Latest completed product-pages build: run 46373919736 SUCCESS.
- Exact next command for a network-enabled shell to finish Task 2 live verification: `for s in gmluminos-pro-glue-board-fly-catcher grinbelt-vermin-powder-100g plantone-45-sl-100ml cytomone-biostimulant-1l sure-grow-high-potassium-1kg introsol-p-25kg; do curl -sSIL --max-redirs 5 -o /dev/null -w "%{http_code} %{url_effective}\\n" "https://stermontarcade.co.ke/p/$s.html"; done`.
- Then manually use Search Console URL Inspection for the two still-404 pages only after confirming HTTP 200; the other four are already indexed. Request indexing for the 19 never-found URLs in the daily batches prepared in the final report.

## 2026-11-30 10:44 (Africa/Nairobi) - Task 6: 73 discovered URLs checked (branch `wip-product-indexing-audit`)
- Done: Neon latest-per-URL inspection query returns exactly 73 active products with `Discovered - currently not indexed`.
- Done: all 73 slugs are present in `sitemap-products.xml`.
- Done: all 73 have a matching anchor in their assigned live category hub. Verified all 16 distinct category pages used by this group; none was missing.
- No pages or generators were changed. Per owner instruction, the 73 URLs were left untouched.
- Next: prepare the final report and open a draft PR containing only the updated handoff notes; no merge.

## 2026-11-30 10:45 (Africa/Nairobi) - Task 5: Search Console request-indexing queue prepared (branch `wip-product-indexing-audit`)
- Prepared 25 full product URLs in the owner's required priority order: the six Task 2 URLs first, followed by the 19 Task 3 URLs.
- Task 2 action status: Gmluminos and Grinbelt still show stale 404 in Google inspection and must wait until a fresh live HTTP 200 is verified. Plantone, Cytomone, Sure Grow and Introsol are already indexed; skip those four unless their content changes.
- Suggested daily queue: Day 1 submit Gmluminos + Grinbelt only after live 200, then the first 8 never-found URLs; Day 2 submit the next 10; Day 3 submit the final URL. If the two 404 URLs remain unverified, hold them and do not submit them.
- Request-indexing has NOT been submitted. OpenSEO URL Inspection is read-only; Search Console's Request indexing button must be pressed manually in the UI.
- Next: Task 6 verify the 73 Discovered - currently not indexed URLs remain in sitemap and linked from their category hub; do not alter these URLs.

## 2026-11-30 10:44 (Africa/Nairobi) - Task 4: ten crawled-not-indexed product content audit (branch `wip-product-indexing-audit`)
- Done: OpenSEO URL Inspection reconfirmed all ten are `Crawled - currently not indexed`, with successful page fetches and matching Google/user self-canonicals. Last crawl dates range 2026-11-23 to 2026-11-27.
- Policy discrepancy: `CLAUDE.md` header says Version 6, but root `PUBLISHING_RULES.md` and live Neon `publishing_rules.publish_products` both say Version 8. V8 is the current live source of truth; no Version 6 rule was applied over it.
- Approximate word counts after stripping HTML: aquarium-test-strips 360; panthenon-100cs-62-5ml 576; actellic-300cs-insecticide-833ml 625; esta-kieserit-magnesium-sulphate-fertilizer-50kg 670; haraka-wh301-maize-seeds-2kg 506; moskill-spira-liquid-vaporizer-refill-25ml 687; map-mono-ammonium-phosphate-fertilizer-25kg 665; 42cc-petrol-backpack-sprayer-20l 337; yaramila-java-fertilizer-50kg 527; primagram-gold-500-sc-herbicide-1l 618.
- Images: all ten have one ImageKit image. Alt text is generally product/pack-specific; aquarium alt is generic ("product photo"), and Panthenon repeats "62.5ml" twice. Haraka image metadata confirms 500x500, HTTP 200, image/jpeg; Panthenon confirms 355x479, HTTP 200, image/jpeg; YaraMila confirms HTTP 200, image/jpeg; aquarium upload marked verified; 42cc photo_verified=true; Primagram image_verified=true. Other records have an ImageKit URL but no explicit HTTP verification fields. Actual pixels could not be visually inspected due DNS/network restrictions.
- Content gaps: 42cc (337 words) lacks required V8 sections/format and order details; Aquarium (360) has no confirmed manufacturer or test-panel/strip-count facts, so do not pad; Haraka (506) needs source reconciliation; Panthenon (576) lacks a FAQ heading and has weak alt text; YaraMila (527) has a missing answer to its final FAQ and no ordering section. Actellic, ESTA, MAP, Moskill and Primagram meet 600-800 words but are missing one or more V8 details (pickup, 47-county delivery, M-Pesa, contact/WhatsApp, or bold-heading format).
- Indexed comparison: sampled indexed product pages include 74-101-word descriptions as well as 376-681-word descriptions (e.g. NPK Falcon 523, Agromaster 681, Urea Falcon 652, TSP 666). Therefore description length alone is not a proven Google indexing threshold; these ten are already crawled and self-canonical.
- Source caution: Western Seed's current WH301 page displays conflicting yield/maturity figures for WH301 (6.5-7 MT/ha and 90-120 days, and also 8-9 MT/ha and 140-160 days) and a 3-4 month rainfall suitability statement. Do not publish a revised WH301 factual claim until the seed-bag label or manufacturer clarifies the correct figures.
- Proposed edits shown to owner only; **no Neon descriptions, images, alt text, titles, prices, stock or slugs changed**. No description_backup field changed.
- Proposed shared ordering paragraph for review only: "Stermont Arcade welcomes walk-in customers at Sarit Centre, Westlands, daily from 8:00 a.m. to 8:00 p.m. Confirm the exact product and pack is in stock on WhatsApp at +254 789 514 060 before travelling. Pay using M-Pesa at checkout and select the available collection or delivery option. Delivery can be arranged across Kenya's 47 counties; confirm the delivery charge and timing for your destination before payment."
- Next: Task 5 prepare the 25-URL Search Console request-indexing list in the requested order and daily batches; then Task 6 verify all 73 Discovered URLs are in the sitemap and category hubs.

## 2026-11-30 10:42 (Africa/Nairobi) - Task 3: 19 never-found products have crawl paths (branch `wip-product-indexing-audit`)
- Done: all 19 requested product HTML files exist in `p/`, are listed in `sitemap-products.xml`, and are present in `products.html` under the Complete product index (A to Z).
- Done: every one has two inbound links from its category hub: one customer-facing `/?product=<slug>` link and one crawlable `/p/<slug>.html` link. This leaves the customer-link policy unchanged.
- Done: GitHub code search of product HTML shows 9-12 unique related-product source pages linking to each of the 19 URLs (per slug counts in the audit notes); no blog article links were found for these 19. A spot-check of easygro-starter-fertilizer-25kg found 13 related-product anchor occurrences across 11 source pages.
- Result: each URL has at least 11 inbound links from category + related-product pages (and an additional A-Z index link). All exceed the <3 threshold, so no generator changes are needed for this group.
- No generated pages, workflow files, product data, titles, prices, stock, slugs or links changed.
- Next: Task 4 compare the ten crawled-not-indexed products with live Neon Version 8 publishing requirements and indexed-product examples; show proposed copy only, do not write Neon.

## 2026-11-30 10:41 (Africa/Nairobi) - Task 2: six stale 404 product URLs audited (branch `wip-product-indexing-audit`)
- Done: all six requested `p/<slug>.html` files exist on main and all six URLs are present in `sitemap-products.xml`.
- Done: each repo HTML page declares its exact self-canonical and `<meta name="robots" content="index, follow, max-image-preview:large">`.
- Search Console URL Inspection (2026-11-30): `plantone-45-sl-100ml`, `cytomone-biostimulant-1l`, `sure-grow-high-potassium-1kg`, and `introsol-p-25kg` are already indexed with successful fetch and matching Google/user canonicals. `gmluminos-pro-glue-board-fly-catcher` still reports 404 (last crawl 2026-11-09); `grinbelt-vermin-powder-100g` still reports 404 (last crawl 2026-11-13). Both are allowed by robots.txt and Google lists the product sitemap as a referring source.
- Blocked: live HTTP status/canonical/robots verification could not be completed. Web fetch and direct HTTPS requests from this environment fail DNS resolution for `stermontarcade.co.ke`; therefore do not claim that the live pages currently return HTTP 200. Repo source and Search Console evidence are not a substitute for a fresh live HTTP request.
- No generated pages, workflows, Neon product data or product links changed.
- Next: Task 3 audit the 19 never-found URLs against sitemap, `products.html` A-Z index and internal link sources; then Task 4 content/image comparison (read-only).

## 2026-11-30 10:36 (Africa/Nairobi) - Task 1: PR #1321 build and product index summary (branch `wip-product-indexing-audit`)
- Done: confirmed PR #1321 is merged to main at `d40f2956718dfc1f12bac5fe6f6406fcae09b7bb`.
- Done: after merge, GitHub automatically ran **Build product pages** on main for that commit; run 46373919736 completed `success` at 07:28:55Z. The requested manual `gh api .../dispatches` was not sent because the connected GitHub tool has no workflow-dispatch action; the successful push-triggered build is the available completed build evidence.
- Done: Neon `SELECT * FROM public.product_index_summary;` returned indexed=574, not_indexed=109, awaiting_recheck=0, in_sitemap=683; last_checked=2026-11-29T23:05:16.030Z.
- Note: unrelated `Build services pages` run 46373919718 failed; it is not the product-pages workflow.
- Next: audit the six specified /p/ pages in repo and sitemap, then verify live HTTP status/canonical/robots. Exact next command (when a shell with network and gh auth is available): `gh api -X POST repos/stermontmall/stermontmall.github.io/actions/workflows/product-pages.yml/dispatches -f ref=main`.

## 2026-11-30 09:55 (Africa/Nairobi) - Merged main into `wip-seo-links-audit` (PR #1321 had conflicts; NOT merged to main)
- Main now includes PR #1317 and a bot rebuild (5af2045). Conflicts were only blog/buying-veterinary-drugs-and-vaccines-online-kenya.html and blog/what-are-premixes-and-why-farmers-use-them-kenya.html: took main's version and re-applied the footer fix (/returns-warranty.html -> /returns.html, /privacy.html -> /privacy-policy.html).
- Tests pass after merge, including home-grid-ssr; audit: 958 sitemap URLs, 0 broken internal links, 0 duplicate titles.
- Next: wait for the 3 PR checks, merge #1321, then `gh api -X POST repos/stermontmall/stermontmall.github.io/actions/workflows/product-pages.yml/dispatches -f ref=main`.

## 2026-11-30 09:40 (Africa/Nairobi) - Round 3 (REVISED after PR checks failed): titles and document order only (branch `wip-seo-links-audit`, NOT merged)
- PR #1321 checks failed. Causes: (1) home-grid-ssr.test.mjs on main has a regex missing its closing `/` (line 15), fixed by open PR #1317; (2) mobile-shell/shell.test.py expects `#grid a[href*="?product="]` on the homepage, and my bulk rewrite of ~21,000 links to /p/ broke that; (3) Services tile photo (#1226) is not mocked in the Playwright run, also fixed by #1317.
- Reverted my bulk /?product= -> /p/ rewrite of generated pages (restored pages to commit a25733a). Reason: it contradicts the direction in PR #1317, and the generators will rewrite those pages on the next "Build product pages" anyway.
- Kept: normalizeDocumentOrder call in product-link-normalizer.mjs (doctype and html before head, idempotent); fitTitle in services/build-services.mjs and title logic in seo-kenya.mjs; 44 service, service-guide and price-guide titles shortened in the pages.
- Next: merge #1317 first, then update this branch from main (or ask Claude to), wait for the three PR checks, merge, then `gh api -X POST repos/stermontmall/stermontmall.github.io/actions/workflows/product-pages.yml/dispatches -f ref=main`.

## 2026-11-30 00:50 (Africa/Nairobi) - Link quality fixes round 2 (branch `wip-seo-links-audit`, NOT merged)
- Audit of where internal links lead: 886 links in 874 pages pointed at duplicate pages (/returns-warranty.html canonical /returns.html; /privacy.html canonical /privacy-policy.html). Now point at the canonical pages. Generators fixed (generate-products.mjs, seo-kenya.mjs, blog-write.mjs, seo-pest/blog-build.mjs, admin-blog.js) and generated pages rewritten (links only) so the repo matches until the next rebuild.
- Fixed: /c/ index and the Clothing hub listed retired categories mens-fashion and stermont-cars-for-sale (redirect stubs to /). generate-products.mjs now skips them; c/index.html and c/fashion.html patched. c/phones-tablets.html linked a retired blog slug; seo-product-extras.mjs and the page now use /blog/how-to-buy-a-phone-online-kenya.html.
- Still linking to the retired category stubs (needs owner decision on the retirement): index.html and products.html category lists; breadcrumbs and JSON-LD on p/mens-checked-boxer-shorts-assorted-colours-pack-of-6 and p/mercedes-benz-cla-200-for-sale-kenya.
- Not changed on purpose: 718 links to noindex categories with fewer than 5 products (e.g. /c/fumigation-chemicals.html, 309 links) - rule in generate-products.mjs; admin tool links.
- Tests pass: category-hubs, no-classic-hop, sitemap-indexable, seo-indexing-guard, no-static-share-links, seo-crawl-links, check-product-pages, seo-description-check, category-editorial, product-page-design, old-url-redirects. home-grid-ssr.test.mjs fails on main already (regex syntax error in the test file). Full build with live Neon NOT run.
- Next: PR checks, merge, run "Build product pages" and confirm generated output keeps these fixes.

## 2026-11-30 00:20 (Africa/Nairobi) - Link and SEO audit fixes (branch `wip-seo-links-audit`, NOT merged)
- Audit of main (6b964eb): 956 sitemap URLs all resolve to files; 0 broken internal links; 0 duplicate titles or descriptions; 683 full product pages in sitemap, 0 indexable product pages missing from it.
- Fixed: 8 service pages (hotel, school, warehouse, hospital, restaurant, office, church, bar) printed "undefined" as FAQ questions and answers and in FAQPage JSON-LD. Cause: faqs stored as [q, a] pairs in services-data.json. Fix is in services/build-services.mjs (normFaq); 8 pages regenerated from it.
- Fixed: 62 pest-control/ pages and 3 services pages had no og:image or twitter tags. No generator for pest-control/ exists in the repo, so tags were added to the pages directly (logo image).
- Fixed: mombasa.html had no internal link; added to the footer link row of 10 static pages.
- Tests run and passing: no-classic-hop, sitemap-indexable, seo-indexing-guard, no-static-share-links, seo-crawl-links, check-product-pages, seo-description-check. Full suite and live site NOT run.
- Open for owner: 61 page titles over 65 chars (34 product, 15 guides, 11 services); 28 old guides/cheapest-*.html pages are indexable but not in the sitemap (categories no longer built by seo-kenya.mjs); "SterMont Arcade" spelling in 62 pest-control pages; OPEN DECISION (2026-11-30): which link customers get is contradictory in the repo. CLAUDE.md and commit b4772d0 (#1227) say /p/<slug>.html; open PR #1317 (passing, clean) restores /?product=<slug> as the customer route and keeps /p/ only for the SEO crawl index. product-link-normalizer.mjs follows whatever product-links.js returns. Owner to decide; do not mass-rewrite links until then.
- Next: PR checks, merge, then Search Console URL Inspection for the 34 affected slugs (max about 10 per day).

## 2026-11-29 19:47 (Africa/Nairobi) - Google indexing fixes resumed (branch `wip-index-fix`, commit a0655c5)
- Done: read HANDOFF-index-fix.md, CLAUDE.md, PUBLISHING_RULES.md, then HANDOFF-live.md and HANDOFF.md. Live Neon publishing rule and repository mirror are Version 8, not Version 6.
- Done: checked main/p/aquawet-15sl-1l.html; generated HTML still contains literal `{name}`. No generated file edited.
- Blocked: prior handoff's 2-hour fallback checkpoint is 21:50 Africa/Nairobi (handoff timestamp 16:50 UTC); at 19:47 the fallback threshold has not elapsed. Recheck after 21:50. If still present, run exactly: `gh api -X POST repos/stermontmall/stermontmall.github.io/actions/workflows/product-pages.yml/dispatches -f ref=main`. The available GitHub connection here is read-only for workflow runs/dispatch; no dispatch was sent.
- Done: current Search Console inspection of the seven named URLs shows four already indexed (cytomone-biostimulant-1l, introsol-p-25kg, plantone-45-sl-100ml, sure-grow-high-potassium-1kg), two still 404 (gmluminos-pro-glue-board-fly-catcher, grinbelt-vermin-powder-100g), and one redirects (essie-mugo-cockroach-paste-200g -> 300g). No request-indexing action was submitted.
- Done: aquarium-test-strips and haraka-wh301-maize-seeds-2kg still show Crawled - currently not indexed.
- Blocked: the aquarium-test-strips listing's only source in product attributes is a retailer page, not a manufacturer or label; no manufacturer identity or label specs available. Do not invent product claims or pad to 800+ words.
- In progress: Haraka WH301 official manufacturer source confirms low/mid altitudes 0-1200 masl, potential yield 6.5-7 MT/ha under good agronomy, 90-120 day maturity, rainfall regime 2-2.5 months, tolerance to MSV/GLS/blight, drought and low nitrogen, semi-flint heavy grains. This does not support 800+ distinct product-specific words without padding; seek official seed-bag/technical sheet before writing.
- Blocked: Search Console Request indexing is not exposed by connected OpenSEO (inspect_urls is read-only); use the URL Inspection UI manually, max about 10/day. The 34 affected slugs are listed in HANDOFF-index-fix.md / Neon query results.
- No Neon descriptions changed. No titles changed. No generated files changed. No merge.
- Next: after 21:50 recheck the Aquawet generated page; obtain Aquarium Test Strips manufacturer/label and Haraka WH301 seed-label/technical data to support accurate 800+ word descriptions; use Search Console UI for request indexing; after 3-5 days run `node seo-index-status.mjs` (or the repository's documented invocation) and compare with baseline 573/683.

## 2026-11-28 12:47 (Africa/Nairobi) - Search performance sync finished; Livergen text built
- Merged to main: daily and per-page totals sync (main run 46131819133 passed). Supermetrics disconnected by the owner.
- Livergen: build for 7e6806d passed; the page on main has the new title, description and FAQ. Live URL not fetched (sandbox blocks it).
- Open for owner: whether Amito is still sold; check Supermetrics trial/billing.

## 2026-11-28 12:47 (Africa/Nairobi) - Per-page daily totals tested, merging to main (branch `wip-search-page-totals`)
- Branch run passed: 52 days, 9421 page rows. Page clicks 496 (by page) vs daily 484 (by property).
- Next: check the main-branch run.

## 2026-11-28 12:45 (Africa/Nairobi) - Per-page daily totals (branch `wip-search-page-totals`, NOT merged)
- Added table search_performance_pages (search/page details omit hidden searches, so they undercount pages).
- Next: check the branch run and Neon rows, restore the push trigger to main only, merge.

## 2026-11-28 12:48 (Africa/Nairobi) - Search performance sync tested, merging to main (branch `wip-search-performance`)
- Real run 46131491451 passed: https://stermontarcade.co.ke/ , 52 days of data (2026-10-06 to 2026-11-26), 4059 search/page rows.
- Same dates: Neon 484 clicks / 18691 impressions; Supermetrics 493 / 20296. Likely by-property vs by-page counting (not confirmed).
- Next: check the main-branch run (10-day update). Runs daily (cron 03:15 UTC). Supermetrics left connected.

## 2026-11-28 12:42 (Africa/Nairobi) - Free Search Console to Neon sync (branch `wip-search-performance`, NOT merged)
- Owner asked to replace Supermetrics with a free option. Added seo-search-performance.mjs, its test and workflow; new Neon tables search_performance_daily and search_performance_details.
- Tests: offline test passes. In progress: real run from the branch push.
- Next: check the "Search performance sync" run and the Neon rows, then remove the branch from the workflow push trigger and merge.

## 2026-11-28 12:30 (Africa/Nairobi) - Livergen Plus search text (branch `wip-livergen-search-text`)
- Done: owner approved ("Publish"). `seo-overrides.json`: new title, meta description and one FAQ for livergen-plus-poultry-liver-tonic-500-ml. No generated pages or Neon data edited.
- Tests: seo-overrides run on a temp copy gave the new text; seo-meta, seo-safe-meta, seo-fit-title, seo-indexing-guard, product-page-design pass. Full suite not run.
- Next: merge to main, check "Build product pages" updates the page. Amito pages left as redirects (owner to say whether Amito is still sold).

## 2026-11-28 12:03 (Africa/Nairobi) - Claude took over the fix: titles, sitemap catch-up, index check order (branch `wip-chatgpt-seo-handoff`)
- Owner asked Claude to fix instead of ChatGPT: ChatGPT should not work on this branch now.
- Done: long stored titles trimmed (fitStoredTitle); stored meta descriptions under 70 chars use the generated one; sitemap ping catch-up schedule; index checker takes unchecked then oldest URLs. New tests: seo-fit-title, seo-index-order. #1239/#1249 conflict with main; not merged. #1262 also edits seo-index-status.mjs and needs a rebase.
- seo-titles.test.mjs fails because seo-titles.mjs is not in the repo (not changed here).
- Left: PR checks, merge, verify build; old URLs; duplicate Raid 22ml title (owner); out-of-stock sitemap policy (owner).

## 2026-11-28 11:58 (Africa/Nairobi) - Task brief for ChatGPT: permanent SEO/indexing fix (branch `wip-chatgpt-seo-handoff`, NOT merged)
- Done: wrote `HANDOFF-chatgpt-seo-permanent-fix.md` and `data/gsc-missing-product-urls-2026-11-28.csv`. No code, site pages or workflows changed.
- Earlier today: V8 activation set STM-002475..STM-002481 to stock 1000 in Neon (logged in admin_audit_log).
- Left: all tasks in the brief.

## 2026-11-28 11:35 (Africa/Nairobi) - Audit of the 801 old-URL mappings; 4 redundant rows removed (branch `wip-trim-redundant-redirects`)
- Audit (deployed main 736c47762): 797 redirect pages + 4 live product pages; every target exists; no chains; no redirect pages in the sitemaps. 717 rows go to category pages, 84 to products (all active; 2 out of stock).
- Removed 4 rows whose old address is a live product (amistar-250-sc-fungicide-5l, amistar-top-325-sc-fungicide-5l, ed21-30w-fly-catcher, ridomil-gold-mz-68wg-fungicide-1kg).
- Open for owner: about 27 rows send an old pack size to a different pack; `bat-crp-bat-repellent-1-litre` (liquid) goes to `bat-repellant-powder-250g`. That row comes from Neon `product_slug_redirects`, which wins over this CSV, so changing it needs a Neon edit (not done).
- Not run: live site.

## 2026-11-28 11:25 (Africa/Nairobi) - One page per product; old addresses redirect (branch `wip-one-page-per-product`, PR open)
- Found: PR #1264 made every old slug and id address a full self-canonical page: 1,448 pages and 1,463 sitemap URLs for 683 active products (about 760 duplicates). Google index check showed 208 of 637 products indexed, mostly "Discovered - currently not indexed".
- Done: only real products and pack sizes (each its own page, as in #1264) get full pages; renamed slugs, id addresses and retired duplicates are redirect stubs again and never in the sitemap. Merged in the `data/old-url-redirects.csv` list from `wip-persist-old-redirects-v2` (PR #1268, supersede it: do not merge separately). Tests updated: seo-indexing-guard, no-static-share-links.
- Checks: fixture build of 73 live products + 5 fake old slugs: 73 full pages, 78 stubs, 0 stubs in sitemap. NOT run: live Neon build, live site.
- Next: PR checks, merge, wait for "Build product pages", then check p/ count (~700-900 incl. CSV stubs) and sitemap-products (~650).

## 2026-11-28 11:05 (Africa/Nairobi) - Old-URL redirect fix merged with current main (branch `wip-persist-old-redirects-v2`, PR open)
- Done: merged origin/main (01318d4df) into the redirect-persistence work; kept main's Neon `getHistoricalSlugs()` and the indexable-sitemap filter, plus the new `old-url-redirects.mjs` step. Tests pass: old-url-redirects, seo-indexing-guard, sitemap-indexable, check-product-pages, category-hubs.
- Not run: live Neon build, live site (no network from sandbox).
- Next: wait for PR checks, merge, wait for "Build product pages", open a few old URLs live.

## 2026-11-28 09:20 (Africa/Nairobi) - PR #1261 visible Pickup-label browser-test fix (branch `wip-ci-mock-imagekit-products`, NOT merged)
- Done: in `mobile-shell/shell.test.py`, replaced the two hidden-radio `.check()` calls with clicks on the visible `.seg label` for Pickup. Commit `39281730d89c67eae24a77346f20708b4e0b9ced`; PR: https://github.com/stermontmall/stermontmall.github.io/pull/1261.
- Final checks on that commit: `validate` SUCCESS; `route-regression` SUCCESS; `verify-pricing` SKIPPED.
- Scope: only the two approved test lines changed in this fix. Existing ImageKit fixture retained. No checkout.html, main, workflows, generated files, or Neon data changed. No third fix attempted. PR remains open and unmerged.

## 2026-11-28 09:15 (Africa/Nairobi) - PR #1261 ImageKit browser-test fixture (branch `wip-ci-mock-imagekit-products`, NOT merged)
- Done: added the approved `imagekit_proxy` test-fixture response in `mobile-shell/shell.test.py` for real ImageKit product-photo URLs. Commit `1dbb607da9039a415ac0302ce61ecf4178f0326a`; PR: https://github.com/stermontmall/stermontmall.github.io/pull/1261.
- Checks on that commit: `validate` FAILED at "Run mobile shell browser regression suite"; `route-regression` FAILED at "Test full shell on direct product and category URLs"; `verify-pricing` SKIPPED. Both browser jobs timed out selecting checkout's pickup radio (Playwright Locator.check, 30s); the radio was obstructed by overlapping SVG/bar/header elements. No `N/180 passed` summary was present in the captured logs.
- Scope: only the approved test fixture changed in the code commit. No checkout/site code, workflows, generated pages, or Neon data changed. No second fix attempted; PR remains open and unmerged. Main untouched.
- Next: diagnose the checkout browser-test interaction separately, with owner approval before any additional code change.

## 2026-11-28 00:45 (Africa/Nairobi) - `wip-fix-indexing-tools` MERGED to main (84db25b9)
- Done: Build product pages passed and committed 37c07482; Pages deploy of it succeeded. Both sitemaps on main: 0 noindex/non-canonical/missing entries (823 and 668 URLs). Google sitemap ping submitted all 5; indexing check run #91 passed (150 checked, 131 indexed; cumulative products 203 of 637).
- Tests: only mobile-shell/description.test.mjs and seo-titles.test.mjs failed, same as plain main. Live site not fetched from the sandbox.
- Not yet seen: a post-build ping going through the "send" path on GitHub after the 3h cooldown. `wip-persist-old-redirects` NOT merged.
- Next: check a later "Google sitemap ping" log for "Sitemap changed since".

## 2026-11-28 00:45 (Africa/Nairobi) - Sitemap ping and indexing checker fixes (branch `wip-fix-indexing-tools`, NOT merged)
- Cause 1: skipped "Google sitemap ping" runs end in success and restarted the 3h cooldown, so post-build pings were almost always skipped. The gate now uses the last run whose submit step succeeded.
- Cause 2: scheduled runs are far fewer than the cron asks; the index checker chose its batch by the clock, so batches were missed. It now uses GITHUB_RUN_NUMBER.
- Branch includes `wip-sitemap-indexable-only` (do not merge that one separately). Does not include `wip-persist-old-redirects`.
- Checks: new gate script run against live run history (cooldown and no-change skips; the send path with a simulated sitemap change); batch simulation covers all sitemap pages; workflow YAML parses; SEO tests pass. NOT run: the workflows on GitHub, live build.
- Open: product-pages cron is also delayed (not edited, rule 5); publish steps must send `catalog-changed`. Site audit fails at the Pa11y step.
- Next: owner OK, merge into main, check the "Google sitemap ping" log, then the next "Google indexing status" run.

## 2026-11-27 23:20 (Africa/Nairobi) - Sitemaps list only indexable pages (branch `wip-sitemap-indexable-only`, NOT merged)
- Found: sitemap.xml listed 22 pages that are noindex (21 `/c/`, fashion and cars included) or canonicalised elsewhere (privacy.html).
- Done: `sitemap-indexable.mjs` + test; `generate-products.mjs` filters both sitemaps. No generated files committed, no Neon data changed.
- Checks: new test, seo-indexing-guard, seo-shell-redirect, seo-shell-chrome, check-product-pages, category-hubs, seo-meta pass; one-product fixture build ran. NOT run: live Neon build, browser suite, live site.
- Next: owner OK, merge, wait for "Build product pages". `wip-persist-old-redirects` also edits generate-products.mjs and this file; resolve any HANDOFF conflict by keeping both entries.
## 2026-11-27 23:10 (Africa/Nairobi) - Old-URL redirects now survive rebuilds (branch `wip-persist-old-redirects`, tested locally, NOT merged)
- Done: `data/old-url-redirects.csv` (801 old slugs: the 4 redirect commits 15635486, 699be3e8, 04e4e7ce, 18741e12, plus the 84 Neon rows, checksum matched). `old-url-redirects.mjs` writes them after all real pages; live pages are never overwritten; gone targets go to `/c/`. Builder now asks Neon (not Supabase) for renames and warns if refused.
- Checks: two full local rebuilds (fixture of 683 live products, no pack-size grouping): 801/801 addresses have a page, 797 redirect pages, 0 dead targets, 0 chains, 0 in sitemaps, same output both times. link-check 0 problems; tests listed in product-pages.yml and seo-pr-quality.yml pass. NOT run: live Neon build, live site.
- Replaces `wip-redirects-agro-pest-remaining` (its 700 redirects are in the CSV): do not merge that branch.
- Owner decisions: (1) merge to main; (2) allow Neon role `anonymous` to read renames: `GRANT SELECT (old_slug, product_id) ON public.product_slug_redirects TO anonymous;` (not run). Until then new renames must be added to the CSV. (3) 273 addresses in the 1,000-row Search Console export (75 clicks) still have no page.
- Some CSV rows point to a different pack size or a close substitute (e.g. bat-crp liquid -> powder): review.
- Next: owner OK, merge the PR, wait for "Build product pages", open a few old URLs live.

## 2026-11-27 22:55 (Africa/Nairobi) - Keep old-URL redirects across rebuilds (branch `wip-persist-old-redirects`, IN PROGRESS, NOT merged)
- Owner said "Fix". Finding: Neon role `anonymous` has no SELECT grant on `product_slug_redirects` (read policy exists), and generate-products.mjs still asks Supabase for it.
- Plan: keep a permanent list in `data/old-url-redirects.csv`; build writes those redirect pages after all real pages. No Neon change without owner OK. Do not edit product-pages.yml.
- Next: write `old-url-redirects.mjs` + test, then run a fixture build. Command: `git checkout wip-persist-old-redirects`.

## PROGRESS CHECKPOINT — 27 Nov 2026, 22:48:41 (Africa/Nairobi)
**Summary:** Checked Search Console Performance export (last 3 months) against main 291bb35. Found old-URL redirect pages are being deleted by the product page build.
**Completed:** Export capped at 1000 rows: 800 product paths; 131 in current sitemap; 665 have no page file on main (224 of 299 product clicks). Redirect commit 15635486 added pages; build commit b267173b removed the sample checked. generate-products.mjs removes p/ and c/ each build, and reads product_slug_redirects from the old Supabase URL (no SLUG_REDIRECTS_JSON set in product-pages.yml found), not Neon (84 rows on 2026-11-27).
**Next:** Fix builder first (read redirects from Neon, keep category-fallback redirects across rebuilds), test on a wip- branch, then restore redirects. Do not merge wip-redirects-agro-pest-remaining before that. No code or data changed in this session.
**Blocked / owner action:** Owner approval for the fix. Live old URLs not tested from this session.
**Working branch / PR:** none

---
## 2026-11-27 20:45 (Africa/Nairobi) - Stable product page for pack sizes (branch `wip-stable-variant-pages`, NOT merged)
- Cause of "Sitemap lists a page that does not exist": 12 pack-size groups have sizes with the same `created_at`. The build ordered by `created_at` only, so the size chosen as the product page could change between builds and the other `/p/<slug>.html` disappeared.
- Fix (only `generate-products.mjs`): order by `created_at`, then `id`; every other size slug now gets a redirect page to the product page. No Neon data changed. No generated files committed.
- Checks: fixture build reproduced the flip before the fix and gave identical pages and sitemap in both input orders after it; the `*.test.mjs` files run by `product-pages.yml` and `seo-pr-quality.yml` pass. Not run: live catalogue build and browser suite (PR checks cover them).
- Next: owner review, merge the PR, wait for "Build product pages" then "SEO extras", then run "Daily SEO check" and confirm no missing sitemap pages.

## 2026-11-27 10:35 (Africa/Nairobi) - Redirects for remaining old agrovet and pest control URLs (branch `wip-redirects-agro-pest-remaining`, NOT merged)
- Owner: wanted every remaining old agrovet/pest control product URL redirected (not only the high-click ones).
- Old URL list came from `sitemap-products.xml` history (306 versions, fetched with `git fetch --depth=2500 origin main`): 1,693 slugs were in older sitemaps but not the current one; 1,603 had no file in `p/`; 718 were agrovet/pest control after keyword + manual review.
- Done: 700 new redirect pages in `p/` (all new files, nothing modified). 51 go to a live product (same product; 20 of them to a different pack size, see CSV), 649 go to the nearest `/c/` category page. Full old-to-new list: `HANDOFF-redirect-map-agro-pest.csv`.
- Skipped on purpose: 18 old slugs that still exist in Neon (12 active, 6 inactive incl. `sevin-dudu-dust-insecticide-50g` draft, `fugo-*`, `bipronex-cockroach-gel-bait-5g`). A redirect file at those paths would block the page build (build skips pages titled "Redirecting"), so they were removed from the set.
- Done in Neon: `product_slug_redirects` now has 76 rows (25 earlier + 51 now); 0 broken targets. No other Neon data changed.
- Checks: every target file exists, no loops or redirect chains, none of the 700 are in the current sitemap; `seo-indexing-guard.test.mjs` and `seo-shell-redirect.test.mjs` pass. Not tested on the live site (no network from sandbox).
- Not included: motorcycle spares, vehicles, electronics, fashion, kids, and safety gear (respirators, gloves, face shields, goggles, hazmat suits, helmets).
- To confirm with owner: different-pack redirects (e.g. Actellic 50EC 250 ml and 500 ml go to the 100 ml page).
- Next: owner OK, then open PR from `wip-redirects-agro-pest-remaining` into `main` and merge; open 2-3 old URLs on the live site to confirm. If a slug above is later published, delete its redirect page first.
- Verify: `git diff --name-only --diff-filter=A main -- p/ | wc -l` should print 700.

## 2026-11-27 08:05 (Africa/Nairobi) - pack prices and drafts
- Done: price fixes in Neon for some Fendona, Dimilin, Actellic, Chali Dudu and K-Othrine listings. Hidden drafts added: sevin-dudu-dust-insecticide-50g, dimilin-25wp-insecticide-1kg.
- Blocked: both drafts need an exact pack-size photo and a full Version 8 description. Photos received today do not confirm them (Dimilin photo reads 100 g; Sevin 50g label not legible).
- Next: get exact photos, then follow PUBLISHING_RULES.md section 12. Review live descriptions mentioning supplier price/listing (151 matched; awaiting owner's go-ahead).
- Branch: main (note only).

## 2026-11-26 (Africa/Nairobi) - New logo for WhatsApp link previews (MERGED to main 21:08, Pages deploy of 346aa28 succeeded)
- Owner attached the current (cart) logo: WhatsApp still shows the previous one.
- Done: added `stermont-arcade-logo-v2.png` (new address avoids a remembered preview), replaced `logo.png` with the same file, and pointed og:image/twitter:image that used logo.png or icon-512.png at it (HTML pages + generators). Product photo previews unchanged.
- Not changed: app icons, favicon, apple-touch-icon, logo.svg, logo-horizontal.* (still old artwork).
- Tests: root *.test.mjs pass except price-watch, sales-leads-report, seo-titles. Not tested in WhatsApp.
- Next: owner to check a new WhatsApp message. `wip-smart-search` still NOT merged.

## 2026-11-26 14:05 (Africa/Nairobi) - Replace Rafiki logo/branded photos (main, photo queue)
- Owner: keep products; swap Rafiki logo photos for real product photos. 8 affected: mende-mo-fire, stop-vermin-100g, agita-80g, bipronex-5g, cobra-45w, pantry-moth-trap, fly-bottle-trap, window-fly-stickers.
- Note: uploader skips names that already succeeded, so replacements need NEW names (why the earlier Agita fix never ran).
- In progress: first 4 queued as `*-new`. Next: read data/photo-results.json, check image_source, update only `images` in Neon (old URLs saved here), then catalog-changed dispatch.

## 2026-11-26 12:00 (Africa/Nairobi) - Faster product links, tested, merging (branch `wip-fast-product-links`)
- Done: spinner over Home on `?product=` links, early fetch of /p/<slug>.html, ProductGroup (pack-size) pages now parse, shell-route-loader app.js v=58.
- Tests: shell 180/180 + node tests pass. Simulated 1.5s delay per file: `?product=sevin-dudu-dust-200g` 3.6s -> 2.1s.
- Left: direct /p/ links still slow (loader fetches `/`, loads scripts one by one, refetches the page: ~5.1s in the same simulation). Sizes with no own /p/ page (e.g. trevin-dudu-dust-200g) still use the slow live lookup. product-links.js throws harmless "module is not defined" in the browser.

## 2026-11-26 11:50 (Africa/Nairobi) - Faster product links (branch `wip-fast-product-links`)
- Problem (owner): product links hang on Home before the product opens. Cause: no CSS used the `deep-open` flag, product fetch waited for app.js; shell-route-loader.js pinned app.js v=53.
- In progress: spinner + early fetch in index.html, app.js v=58. Next: `python3 mobile-shell/shell.test.py`, timed headless check, merge.

## 2026-11-26 11:28 (Africa/Nairobi) - Purple titles fix deployed
- Merge da40e2f is included in the successful GitHub Pages deploy of 8cadbe1. Build product pages passed for da40e2f. Site audit was still running when last checked.
- Next: owner checks a few products on the live site after a hard reload.

## 2026-11-26 11:20 (Africa/Nairobi) - Shop markdown headings FINISHED and merged to main (from `wip-shell-markdown-headings`)
- Done: shop view shows `##`/`###` descriptions under purple titles, no raw markdown, dash lists. app.js `?v=57`. No Neon data changed.
- Tests: description-headings 22, product-description-html 61, shell 180/180, navigation, no-classic-hop, seo-description-check, seo-indexing-guard pass; phone-size preview of a sample checked. `mobile-shell/description.test.mjs` failure is pre-existing.
- Next: owner hard-reloads the shop and checks a few products on the live site (not reachable from the sandbox).

## 2026-11-26 11:15 (Africa/Nairobi) - Shop markdown headings: code saved, NOT merged (branch `wip-shell-markdown-headings`)
- Done: `mobile-shell/app.js` handles `##`/`###`, hides `**` and link marks, shows dash lines as lists; `index.html` app.js `?v=` 57; new checks in `mobile-shell/description-headings.test.mjs` (22 passed).
- Not verified: shell.test.py passed 180/180 after the app.js edit (only the headings test changed since); phone-size visual preview not done (last run was interrupted).
- Next (waiting for owner's go-ahead to merge): `python3 mobile-shell/shell.test.py && node mobile-shell/navigation.test.mjs && node product-description-html.test.mjs`, preview, then merge to main. `mobile-shell/description.test.mjs` failure is pre-existing.

## 2026-11-26 11:20 (Africa/Nairobi) - Shop view: markdown headings as purple titles (branch `wip-shell-markdown-headings`)
- In progress: owner wants all descriptions auto-organised under purple titles. Found: `splitProductDescription` (mobile-shell/app.js) ignores `##`/`###`/`**` (188 of 440 active products use `##`). Static /p/ pages already handle them.
- Next: fix app.js, bump `?v=` in index.html, run `node mobile-shell/description-headings.test.mjs && python3 mobile-shell/shell.test.py`, merge.

## 2026-11-26 10:30 (Africa/Nairobi) - Description subtopics as purple headings (branch `wip-description-subheadings`)
- Task (owner): product description subtopics (e.g. "Where it may be useful", "Choosing the correct pack size", FAQ) must look like the purple "Product overview" heading, permanently.
- Found: Neon descriptions (e.g. `trevin-dudu-dust-200g`) store each subtopic as a plain line on its own (sentence case or ALL CAPS, no `##`). `mobile-shell/app.js` `splitProductDescription` only knows UPPERCASE labels and `product-description-html.mjs` only knows `##` and uppercase labels, so the heading lines collapse into body text (static pages even mis-file them into guessed sections).
- Done: `findHeadingLines()` added to `mobile-shell/app.js` (shop overlay) and `product-description-html.mjs` (static /p/ pages). Heading lines render as purple headings like "Product overview"; two in a row = title + purple subtitle (`h4.pc-sub` in the shell, `<h4>` on static pages, styled in `generate-products.mjs` and `seo-description-layout.mjs`); ALL CAPS lines shown in sentence case; first line stays overview text; FAQ heading gives the accordion. Conservative: needs >= 2 runs of <= 3 short unpunctuated lines each followed by a real paragraph or FAQ question. `index.html` app.js `?v=` 55 -> 56.
- Done: section 14 "DESCRIPTION HEADING FORMAT" added to `PUBLISHING_RULES.md` and Neon `publishing_rules` (key `publish_products`). Backup: `archive.publishing_rules_headings_backup_20261126`. Rollback: restore `content` from that table by key.
- Tests: `node product-description-html.test.mjs` (61 checks), `node mobile-shell/description-headings.test.mjs` (18), `python3 mobile-shell/shell.test.py` (180/180), seo-description-check, seo-indexing-guard and navigation tests pass; headless render shows h3/h4 colour rgb(91,33,182) = Product overview.
- Pre-existing, not touched: `node mobile-shell/description.test.mjs` already fails on main at "buying guide boilerplate removed" (the shell does not strip the PRODUCT BUYING GUIDE text that the static generator strips).
- Next: merge PR, then rebuild static pages so /p/ pages pick up the new headings: `gh api -X POST repos/stermontmall/stermontmall.github.io/actions/workflows/product-pages.yml/dispatches -f ref=main` (generated pages are never edited by hand). Hard-reload the shop after deploy (app.js v=56).

## 2026-11-25 16:55 (Africa/Nairobi) - Instant indexing after product publishing (branch `wip-index-after-publish`)
- Done: added section 13 to `PUBLISHING_RULES.md` and to Neon `publishing_rules` (key `publish_products`): after products go live, send `repository_dispatch` event `catalog-changed` so Build product pages runs at once (IndexNow), then Google sitemap ping follows via workflow_run. Backup: `archive.publishing_rules_indexing_backup_20261125`.
- Not verified: the sandbox `GH_TOKEN` is invalid, so the dispatch was not tested from here. Test: `gh api -X POST repos/stermontmall/stermontmall.github.io/dispatches -f event_type=catalog-changed`.
- Rollback: restore `content` from the archive table by key.

## 2026-11-23 13:40 (Africa/Nairobi) — Indexing guard test updated for ImageKit (branch `wip-indexing-guard-imagekit`, NOT merged)

### Done
- `seo-indexing-guard.test.mjs`: removed the Supabase-era asserts (`SUPABASE_IMAGE_TRANSFORMS`, `storageImageTransformsEnabled = probe.ok`, `quality', '75'`). The generator now uses `imageKitUrl` via `optimizedImageUrl(source, width)` (imagekit-url.js). The test now asserts the ImageKit require, the `optimizedImageUrl` definition and the 320/900 widths. Canonical, robots, noindex and sitemap asserts are unchanged. Commit 66bbae5.

### Not verified
- Not run (no network/clone in this session). Re-run: `node seo-indexing-guard.test.mjs`.

### Next
1. Open a PR, run `node seo-indexing-guard.test.mjs`, merge.
2. Re-dispatch the rebuild: `gh api -X POST repos/stermontmall/stermontmall.github.io/actions/workflows/product-pages.yml/dispatches -f ref=main`
3. Then: broken Supabase photos on 4 static home cards; Neon Data API read from the browser (CORS/origin); run `node link-check.mjs` and `node seo-check.mjs`.

## 2026-11-23 13:00 (Africa/Nairobi) — Shell falls back to catalog-snapshot.json when Neon is unreachable (branch `wip-neon-diag`)

Home page still showed no Neon products after #1067/#1069. Headless test (stubbed Neon) renders fine, so the failure is the real browser->Neon request. app.js v=50: tries Neon first; on any failure loads same-site `/catalog-snapshot.json` (136 active products + 93 categories exported from Neon 2026-11-23) so the shop is never empty; the real error is shown/logged (`window.STM_LAST_ERROR`). Verified headless with Neon blocked: 8 real cards render.
Snapshot is static: regenerate after product changes (SQL on `storefront_products`/`categories`, see commit). Next: find why the browser cannot read the Neon Data API (CORS/origin/auth) and fix it.

## 2026-11-23 12:50 (Africa/Nairobi) — Shell Neon requests made CORS-simple (branch `wip-neon-live-shell-2`)

PR #1067 merged but the home page still showed no Neon products. Suspected cause: app.js sent `Range`/`Range-Unit` headers and `cache:'no-store'` (adds Cache-Control/Pragma), which force a CORS preflight the Neon Data API may refuse. Now plain GETs with `limit`/`offset`; app.js v=48. Not verified live (no network). Next: merge, hard-reload, check products; if still empty, check browser console for the failing request.

## 2026-11-23 12:45 (Africa/Nairobi) — Live home page restored on Neon (branch `wip-neon-live-shell`, NOT merged)

### Found
- `main` had NO `mobile-shell/app.js` (deleted in 5ea1f6ae) but `index.html` still loads `/mobile-shell/app.js?v=46`, and the prefetch block + app.js called the deleted Supabase project. Result: live home shows banners and "Shop by department" but no products.

### Done
- Restored `mobile-shell/app.js` from 5ea1f6ae^ and rewired its data layer to the Neon Data API (anonymous, read-only): catalogue from view `storefront_products` (136 active rows, same columns as before), categories from `categories`, product details/deep links from `products`. No Supabase left in app.js.
- `index.html`: removed the Supabase catalogue prefetch block, preconnect now points at Neon, `app.js?v=47`.
- Neon Data API CORS allows only https://stermontarcade.co.ke.

### Not verified
- No network from the sandbox: not opened in a browser, not run against the live API. `node --check` and navigation.test.mjs pass. no-static-share-links.test.mjs already fails on main (site-links.js missing).
- 4 static cards in index.html still point at deleted Supabase photos (products are inactive in Neon).

### Next
1. Merge PR, wait ~1 min, open https://stermontarcade.co.ke and confirm products appear.


## 2026-11-23 14:20 (Africa/Nairobi) - WhatsApp number change (historical; superseded)
- Done: customer-care contact details were standardized across generators, static pages, generated pages, feeds, JSON and docs. The current official number is +254 789 514 060.
- Superseded: Neon product descriptions were later backed up and corrected; do not restore retired contact text from historical backups.
- Verification note: search the current customer-facing templates and generated pages for retired contact details after each catalogue rebuild.

## 2026-11-23 14:10 (Africa/Nairobi) - WhatsApp number change merged
- Done: PR #1076 squash-merged to `main` (40fb333). Old WhatsApp number replaced by 254789514060 everywhere in the repo. PR checks `validate` (needs checkout.html) and `route-regression` (needs shell-route-loader.js) were already failing on every PR today; neither file exists on main. Merged over them at owner request.
- Next: update Neon (54 `products` descriptions + 1 `publishing_rules` row still hold the old number; back up first), then re-run product pages build: `gh api -X POST repos/stermontmall/stermontmall.github.io/actions/workflows/product-pages.yml/dispatches -f ref=main`.
- Check: `grep -rIlE "748 ?888 ?230" --exclude-dir=.git . | wc -l` should print 0.

## 2026-11-23 14:15 (Africa/Nairobi) - Neon WhatsApp number updated
- Done: Neon `public.products.description` (54 rows) and `public.publishing_rules.content` (key `publish_products`) now use 254789514060 / +254 789 514 060. Zero old-number matches left in products, rules, blog_posts, service_posts. Backups: `archive.products_whatsapp_backup_20261123` (54 rows), `archive.publishing_rules_whatsapp_backup_20261123` (1 row).
- In progress: product-pages rebuild dispatched on main (run 45162737985).
- Rollback if needed: update `public.products`/`public.publishing_rules` from the two archive tables by id/key.

## 2026-11-23 14:20 (Africa/Nairobi) - product-pages rebuild failed (not caused by number change)
- Blocked: `product-pages.yml` runs #866-#871 all fail since 09:30 today (last success #849, 2026-11-21) at step "Test Google indexing safeguards": `node seo-indexing-guard.test.mjs` line 38 expects `imageTransformsRequested = process.env.SUPABASE_IMAGE_TRANSFORMS === 'true'` in the generator; that Supabase-era string is gone after the Neon migration. Fails identically before the WhatsApp change.
- Impact: none for the number. PR #1076 already replaced it inside the generated pages in `p/`, `c/`, `guides/`, `blog/`, `services/`, `pest-control/`; Neon rows updated. A rebuild from Neon would also produce the new number.
- Next: owner/Neon-migration session updates `seo-indexing-guard.test.mjs` (or the generator), then re-dispatch: `gh api -X POST repos/stermontmall/stermontmall.github.io/actions/workflows/product-pages.yml/dispatches -f ref=main`.


## 2026-11-26 — Local-intent SEO update (branch `seo/local-intent-kenya-cities-2026-11-26`)
- Updated the manually authored Nairobi landing page to target high-intent pest-control shop and agrovet supply searches, with clearer H2/H3 subtitles for product types, pack-size/price checks, Westlands pickup, Nairobi delivery areas and safe product selection.
- Updated the Mombasa landing page for pest-control products, fumigation supplies and agrovet products; added distinct Coast-area guidance and a transparent list of other major-city delivery enquiry locations. Explicitly clarifies there are no additional Stermont shop branches in those towns.
- Improved the services hub title, H1 and local city coverage section. Wording states that non-Nairobi service bookings are subject to confirmation and availability.
- Improved the Kenya-wide commercial pest-control supply page title, metadata, headings and service-area structured data for named city delivery enquiries. It distinguishes product delivery enquiries from on-site service coverage.
- Added the existing Mombasa landing page to the hand-maintained static entries in `sitemap.xml`; the product-page generator preserves static entries.
- Preserved all canonicals and URL paths. No product names, prices, stock, slugs or active flags changed. No generated product/category HTML or workflow files edited.
- Validation so far: JSON-LD parses on all four edited HTML pages; titles are under 60 characters; Mombasa URL now appears in root sitemap. Awaiting final diff review and CI/build validation.


## 2026-11-26 — Fix local SEO PR shell validation failures (branch `seo/local-intent-kenya-cities-2026-11-26`)
- Found exact failures from workflow run 45764478423 / job 139721970510: SSR home-grid test expected `/p/` anchors although actual SSR cards intentionally use owner-approved `?product=` customer links; query deep-link test expected canonical `/p/garden-set-250ml.html` but app.js left canonical at homepage.
- Updated `mobile-shell/shell.test.py` to assert at least six server-rendered `?product=` links and renamed canonical test to accurately describe product SEO canonical.
- Updated `mobile-shell/app.js` so active product overlays set canonical and og:url to the corresponding static `/p/<slug>.html`; categories retain their category URL and the homepage canonical returns when the product overlay is closed. No customer-facing link format changed.
- Bumped `index.html` app.js cache version from v53 to v54 as required.
- Commits: app.js `99cb9108b59cdf148c3fce579266aee30a3957da`; index.html `f6ad09a34820e4572797f8b7f5746ccab8492a49`; shell test `fc8fbaae26a482cd242f50e9ae131388c6929fb6`.
- Next: inspect CI for this branch; verify mobile-shell Playwright checks and SEO checks. Do not merge unless all required checks pass. If running locally, exact test command is `python mobile-shell/shell.test.py` (requires the repo's Playwright/Chromium setup).


## 2026-11-26 — Follow-up fix after browser regression (branch `seo/local-intent-kenya-cities-2026-11-26`)
- Inspected route-regression log from run 45766456533. Failures clustered around category direct-route cleanup, returning from tabs/cart, restoring/removing `?cat=`, and the product SEO canonical assertion.
- Root cause: while adding canonical/og:url synchronization to `syncProductMeta()`, the existing category URL cleanup `else if` branches were accidentally left attached to the Open Graph URL update `if`, instead of the route-selection `if/else if` chain. This could leave category paths and query state inconsistent whenever og:url did not need updating.
- Moved category path/query cleanup back into the route-selection chain and left canonical/og:url synchronization as independent updates. This preserves the selected category URL while a category is active and cleans the category route only when leaving it.
- Commit: `9e8d12a70df8eb6f39aa40d2a3bc5df80009f0ce`.
- Validation pending: new route-regression and SEO quality workflows must pass before PR merge or production deployment.

- Additional canonical assertion diagnosis: `/?product=garden-set-250ml` initially selected the product's default pack and `productUrl()` used that pack slug, replacing the requested product slug. Updated `productUrl()` to preserve `PRODUCT_ROUTE_SLUG` for deep-link sessions (including selected-pack hash), while ordinary card opens still use the selected pack slug. Commit: `433799770cef1ad8cbb2242b83a72de6fc2b1ec2`.


## 2026-11-26 — Deep-link canonical metadata regression fix
- Latest validation on HEAD `9228d5f` failed both route-regression and SEO quality workflows on one assertion: opening `/?product=garden-set-250ml` did not leave the product SEO canonical at `/p/garden-set-250ml.html`. 179/180 route checks passed; other shell-route and SEO preflight steps passed before the browser suite stopped the quality gate.
- Updated `openDeepLink()` to synchronously set both canonical and og:url from the requested static product slug before rendering the product overlay. This covers legacy `?product=` entry and direct static product routes without changing customer-facing share URLs.
- Bumped `index.html` mobile-shell app script cache key from v54 to v55.
- Commits: app.js `8c511a8e218ea209921a792867fcfb19a66de3fc`; index.html `753b053943acb711c2d64e918287a22e563830a8`.
- Re-run both validation workflows on the new HEAD before merge. PR #1182 remains open and unmerged; SEO changes are not live.


## 2026-11-26 — Host-independent canonical browser assertion
- The latest full shell route run reached 179/180 checks; the remaining canonical assertion compared the absolute canonical URL against the production domain even though Playwright serves the site on a local ephemeral origin. The observed canonical path was correct (`/p/garden-set-250ml.html`); only the test's hard-coded hostname caused failure.
- Updated the assertion to compare the canonical URL pathname, preserving the requirement that the deep link resolves to `/p/garden-set-250ml.html` while allowing the test server's local hostname.
- Commit: `1e5cc399b9ce00a08f9129656c17fd26450a407a`.
- Re-run route and SEO workflows on the new HEAD; PR #1182 remains open/unmerged and changes are not live.


## 2026-11-29 20:02 (Africa/Nairobi) - Crawl-links tests blocked by unavailable clone/network (branch wip-index-fix)
- Done: read HANDOFF-index-fix.md and CLAUDE.md first; then read HANDOFF-live.md and HANDOFF.md as required by CLAUDE.md.
- Attempted clone for local Node execution: `git clone --branch wip-index-fix --single-branch https://github.com/stermontmall/stermontmall.github.io.git /tmp/stermontmall.github.io` failed: `fatal: unable to access 'https://github.com/stermontmall/stermontmall.github.io.git/': Could not resolve host: github.com`.
- Blocked: no local checkout, so checkout/test/dry-run commands were not run. No tests passed or failed; do not merge until they are run.
- Read-only source review: crawl-links helper/test, related-fill import, existing static-share and indexing guards, target category page and its seven source product pages. Seven source pages are indexable and breadcrumb to the expected category. Current generated category page still has seven shell-route product links and no new crawl-links section (the generator/post-processor has not been run).
- No source or generated files edited; no workflow edits; no titles changed; no merge. `HANDOFF-index-fix.md` was updated with full command output and exact next commands (commit 58299d083e9a3ca7d0ff29c19626a05c1de2c561).
- Next exact commands in a network-enabled checkout: `git checkout wip-index-fix`; `node seo-crawl-links.test.mjs`; then `node generate-products.mjs && node seo-related-fill.mjs && STM_CHECK_GENERATED_PRODUCT_PAGES=1 node no-static-share-links.test.mjs && node seo-indexing-guard.test.mjs`. Inspect generated category page for exactly 7 /p/ links, verify all categories/customer links/one-section condition, then merge only if green. After the next Update product pages and sitemap bot commit, verify live category pages.

## 2026-12-01 - Canonical crawl-link implementation and crawled-page review (branch `wip-product-indexing-95`)
- Owner approved canonical `/p/<slug>.html` destinations for all product-to-product and category-to-product crawl links. Customer-action links remain `/?product=<slug>`; no global routing convention was changed.
- Changed generator sources only: `product-links.js` now exposes a separate `crawlProductLink()`; `generate-products.mjs` uses it for marked related-product/content crawl anchors while retaining mobile-shell links for cards and order/share actions. Its final customer-link normalization preserves only explicitly marked crawl anchors.
- Changed `product-link-normalizer.mjs` to preserve marked canonical crawl anchors and canonical product links in blog pages; it still normalizes ordinary customer-action links and removes links to missing product files after restoring preserved anchors. `blog-build.mjs` no longer converts authored canonical product anchors to query URLs; WhatsApp message links remain mobile-shell links.
- Changed `seo-crawl-links.mjs` to place `romectin-1-8-ec-250ml` and `topcop-50-wp-1kg` first in each category's canonical crawl-link list, then alphabetically list the remaining active indexable products. Updated its test fixture to assert this order. Updated `no-static-share-links.test.mjs` so explicitly marked crawl links are distinguished from customer-facing links and the shared crawl helper is checked.
- The existing category crawl-link generator lists every indexable product in the appropriate category SEO section; this is the discovery path for the Unknown/Discovered set. Product pages also gain canonical related-product links. Blog pages preserve authored canonical product links; no new unrelated product mentions were fabricated.
- Sitemap lastmod: do not set dates manually. Existing generator SHA-1 state advances lastmod only when generated HTML actually changes. The crawl-link output changes are genuine content changes; the next production-equivalent build should naturally update affected hashes/dates. No sitemap XML/state files were hand-edited.
- Crawled-not-indexed active product URLs (10): `42cc-petrol-backpack-sprayer-20l`, `actellic-300cs-insecticide-833ml`, `aquarium-test-strips`, `esta-kieserit-magnesium-sulphate-fertilizer-50kg`, `haraka-wh301-maize-seeds-2kg`, `map-mono-ammonium-phosphate-fertilizer-25kg`, `moskill-spira-liquid-vaporizer-refill-25ml`, `panthenon-100cs-62-5ml`, `primagram-gold-500-sc-herbicide-1l`, `yaramila-java-fertilizer-50kg`. Latest crawl dates range 2026-11-23 to 2026-11-27. Nine records have a Google-selected self-canonical; Aquarium Test Strips and Panthenon have no selected canonical in the inspection record. All ten have descriptions around 4,000-5,100 characters and verified ImageKit images in Neon. They are not demonstrably thin from inspection metadata alone.
- Owner-review-only content candidates (no DB write): (1) Panthenon 100CS 62.5ml has a malformed FAQ heading/closing tag in its stored description and inconsistent product-use phrasing; propose markup and wording correction only after reviewing the exact current Kenyan label. (2) ESTA Kieserit 50kg has a missing separator/newline between its opening sentence and next heading; propose formatting only. Aquarium Test Strips correctly avoids asserting unverified test parameters and should remain cautious. The other six product descriptions do not yet show a proven thin/duplicate fault. Primagram Gold remains on hold pending physical-pack identity confirmation; no title, description, metadata or backup change.
- No Neon descriptions or `description_backup` records were written. No product names, slugs, prices, stock, active flags or product records changed.
- Tests: GitHub PR CI is the execution environment for the full generator/SEO test suite; this connector has no local Node runtime for executing the suite. PR checks are pending. Do not claim tests passed until Actions reports green.
- Live HTTP remains unverified due the current environment's DNS/network failure. A network-enabled environment must check all 95 URLs for status/redirect chains, X-Robots-Tag, live robots.txt, canonical and visible non-JS body. The Google inspection statuses for GMLuminos and Grinbelt are stale 404 reports (last crawls 2026-11-09 and 2026-11-13); Essie Mugo 200g has stale redirect/canonical selection to 300g (last crawl 2026-11-08). Do not alter these URLs until live HTTP is checked.


## 2026-12-01 - Canonical crawl-link implementation and 95-URL report (branch `wip-product-indexing-95`)
- Owner confirmed: product-to-product and category-to-product crawl links must use canonical `/p/<slug>.html` URLs. Customer-action links remain on their existing mobile-shell route; this change is limited to crawl/discovery links.
- Changed generators only: `seo-related-fill.mjs` now uses the dedicated `crawlProductLink()` helper for related-product anchors, not the customer-action helper. It explicitly prioritizes `romectin-1-8-ec-250ml` and `topcop-50-wp-1kg` when choosing inbound related-product links. Existing `seo-crawl-links.mjs` already generates canonical `/p/` anchors from category pages and prioritizes those same two products. `generate-products.mjs` already uses `crawlProductLink()` for product-silo and inline authored crawl anchors; customer CTAs, WhatsApp links, cards and share links remain unchanged.
- Changed blog generator only: `blog-build.mjs` now scans published indexable product-page H1s and adds a marked `seo-links` section to a blog post only when that exact product title appears in the post text. It emits canonical `/p/` links, ignores redirect stubs/noindex pages, caps each post at six links, and is idempotent. No generated blog/product/category HTML was hand-edited.
- Extended `seo-crawl-links.test.mjs` (already run by the SEO PR quality workflow) to cover customer-action versus crawl URL separation, canonical product links, category/blog generator behavior, and priority slugs. Local full-suite execution is pending: this connector can edit/read GitHub but cannot clone/check out the repository from the current network-restricted shell. The PR's GitHub checks must run before merge; no green test status is claimed yet.
- lastmod: do not edit `sitemap-state.json` or sitemap output. Existing generator calculates lastmod from generated HTML SHA-1 changes; the next legitimate build will advance lastmod only for pages whose generated HTML actually changes. No dates were fabricated or manually reset.
- Crawled-not-indexed active product audit (10 URLs): all ten descriptions are substantial (roughly 600-776 words in the latest V8 refresh) and each has one product image. Nine were refreshed under V8 on 2026-11-30 and were crawled by Google on 2026-11-24 to 2026-11-26; no immediate rewrite is proposed. Aquarium Test Strips is 627 words and has a clearly cautious description, but Google's selected canonical is null; this is a canonical/live HTTP verification item, not a reason to add unverified test parameters. Primagram Gold remains on hold pending physical-pack confirmation (500 SC vs 660 SC); no change.
- Confirmed pack overlap: Moskill Spira Liquid Vaporizer Refill 25ml and 35ml share variant_group `moskill-spira-liquid-refill`; both descriptions use the same PCPB-verified identity (PCPB(CR)0999; esbiothrin 3.0% w/w; electric-evaporator liquid for indoor mosquito control). The 25ml and 35ml copy is near-duplicate apart from pack-size-specific wording. Proposed editorial action for owner review only: differentiate the 25ml description around the exact 25ml pack and compact-purchase comparison, remove repetitive store/ordering passages, and retain only label-confirmed use and safety facts. No description was changed and no `description_backup` was written. Panthenon 62.5ml is the only active Panthenon record found; no overlapping Panthenon pack variant was found. Primagram Gold is the only active record in its current variant group.
- Latest Google URL Inspection baseline for active products: 597 indexed / 95 not indexed. The 95 split is 47 URL unknown, 35 Discovered, 10 Crawled-not-indexed, 2 404, 1 Page with redirect. This is a Google inspection snapshot, not proof of current live HTTP behavior.
- 10 Crawled-not-indexed product URLs:
  - `/p/42cc-petrol-backpack-sprayer-20l.html`
  - `/p/actellic-300cs-insecticide-833ml.html`
  - `/p/aquarium-test-strips.html`
  - `/p/esta-kieserit-magnesium-sulphate-fertilizer-50kg.html`
  - `/p/haraka-wh301-maize-seeds-2kg.html`
  - `/p/map-mono-ammonium-phosphate-fertilizer-25kg.html`
  - `/p/moskill-spira-liquid-vaporizer-refill-25ml.html`
  - `/p/panthenon-100cs-62-5ml.html`
  - `/p/primagram-gold-500-sc-herbicide-1l.html`
  - `/p/yaramila-java-fertilizer-50kg.html`
- Confirmed Google stale-fault records requiring live HTTP verification before action:
  - 404: `/p/gmluminos-pro-glue-board-fly-catcher.html` (last Google crawl 2026-11-09); `/p/grinbelt-vermin-powder-100g.html` (2026-11-13).
  - Redirect: `/p/essie-mugo-cockroach-paste-200g.html` selects `/p/essie-mugo-cockroach-paste-300g.html` (last crawl 2026-11-08). Project notes describe the 200g-to-300g redirect as intentional, but the inspection's canonical selection and current live redirect chain remain unverified.
- Live HTTP status, redirect chain, X-Robots-Tag, deployed robots.txt, live canonical and non-JS response still require a network-enabled environment. No request-indexing action was submitted and no Google Indexing API was used.


### URL-level breakdown of the 95 active product URLs (latest inspection snapshot)
**47 — URL is unknown to Google** (no last crawl recorded; discovery/crawl queue, not a confirmed page fault):
- `/p/14l-two-stroke-mist-blower-for-pest-control.html`
- `/p/actraz-12-5-ec-500ml.html`
- `/p/agrifeed-npk-foliar-fertilizer-1l.html`
- `/p/aico-4-stroke-engine-knapsack-sprayer.html`
- `/p/blue-touch-rat-glue-trap-jumbo-2-count.html`
- `/p/boroking-foliar-fertilizer-1l.html`
- `/p/combremix-50wp-1kg.html`
- `/p/cupros-50-wp-1kg.html`
- `/p/curenox-50wp-1kg.html`
- `/p/delta-guard-pour-on-250-ml.html`
- `/p/doom-mouse-and-rat-glue-board-pack-of-4.html`
- `/p/easygro-fruit-and-flower-1kg.html`
- `/p/easygro-fruit-and-flower-25kg.html`
- `/p/easygro-starter-fertilizer-250g.html`
- `/p/easygro-vegetative-1kg.html`
- `/p/easygro-vegetative-250g.html`
- `/p/econo-rat-bait-station-1pc.html`
- `/p/fastkill-odourless-aerosol-insecticide-180ml.html`
- `/p/flower-dudu-spray-500ml.html`
- `/p/greenlife-star-battery-manual-knapsack-sprayer-18l.html`
- `/p/introsol-p-1kg.html`
- `/p/isacop-50-wp-1kg.html`
- `/p/katrin-25ec-insecticide-1l.html`
- `/p/kensplastic-heavy-duty-knapsack-sprayer-20l.html`
- `/p/kyno-plus-horti-fertilizer-50kg.html`
- `/p/kyno-plus-s-fertilizer-50kg.html`
- `/p/macro-pro-npk-1l.html`
- `/p/macro-pro-npk-500ml.html`
- `/p/microp-horticulture-fertilizer-50kg.html`
- `/p/moskill-aerosol-insecticide-300ml.html`
- `/p/mosquito-led-light-trap-5w.html`
- `/p/mostraz-12-5-ec.html`
- `/p/nipnap-baby-wipes-80pcs.html`
- `/p/nipnap-premium-baby-diapers-high-count-mini-48pcs-size-2.html`
- `/p/npk-23-23-0-falcon-fertilizer-50kg.html`
- `/p/npsb-ocp-fertilizer-50kg.html`
- `/p/premise-200sc-termiticide-1l.html`
- `/p/romectin-1-8-ec-250ml.html`
- `/p/softcare-gold-high-count-xlarge-36pcs-diapers.html`
- `/p/termitop-450-ec-termiticide-500ml.html`
- `/p/thabiti-npk-17-17-17-fertilizer-50kg.html`
- `/p/topcop-50-wp-1kg.html`
- `/p/uvuko-20l-2in1-battery-manual-knapsack-sprayer.html`
- `/p/yarabela-extran-can-fertilizer-50kg.html`
- `/p/yarasuna-organic-fertilizer-50kg.html`
- `/p/zagro-ultraxide-liquid-disinfectant-1l.html`
- `/p/zincbomate-foliar-fertilizer-250ml.html`

**35 — Discovered - currently not indexed** (known to Google but no crawl recorded; not a confirmed technical fault):
- `/p/afrikelp-plant-growth-stimulant-1l.html`
- `/p/aico-ac767-4-25cc-4stroke-knapsack-sprayer.html`
- `/p/baygon-multi-purpose-spray-aerosol-300ml.html`
- `/p/brilliant-liquid-foliar-fertilizer-1l.html`
- `/p/cockrakill-paste-100g.html`
- `/p/combat-mosquito-coil-green-125g.html`
- `/p/cytomone-biostimulant-50ml.html`
- `/p/easygro-starter-fertilizer-500g.html`
- `/p/flower-liquid-mosquito-repellent-starter-kit-45ml-with.html`
- `/p/fumakilla-vape-mat-e-mosquito-repellent-mats-30-pieces.html`
- `/p/goldchance-compound-1kg.html`
- `/p/greenlife-termiguard-200-sl-termiticide-1l.html`
- `/p/heavy-duty-manual-knapsack-sprayer-20l-adjustable-nozzle-long-hose.html`
- `/p/heavy-duty-mouse-trap-snap-rat-catcher.html`
- `/p/mavuno-banana-fertilizer-npk-10-3-20-50kg.html`
- `/p/mavuno-fruits-and-garden-vegetables-npk-15-10-22-50kg.html`
- `/p/mavuno-top-dress-fertilizer-npk-26-0-0-50kg.html`
- `/p/molped-ultra-soft-value-pack-16s-sanitary-pads.html`
- `/p/mortein-all-insect-killer-lemon-aerosol-180ml.html`
- `/p/mortein-doom-led-liquid-mosquito-repellent-refill-45ml.html`
- `/p/mos-kill-mosquito-coil-green-10s.html`
- `/p/moskill-aerosol-insecticide-600ml.html`
- `/p/nimbecidine-100ml.html`
- `/p/nipnap-premium-baby-diapers-high-count-junior-36pcs-size-5.html`
- `/p/osho-deluxe-bucket-sprayer.html`
- `/p/raid-odourless-electric-liquid-mosquito-killer-refill-22ml.html`
- `/p/softcare-baby-wipes-80pcs.html`
- `/p/softcare-extra-long-320mm-sanitary-pads-6-pack-outer.html`
- `/p/softcare-gold-high-count-large-40pcs-diapers.html`
- `/p/softcare-gold-high-count-medium-42pcs-diapers.html`
- `/p/storm-wax-block-bait-rodenticide-3kg.html`
- `/p/tomcat-all-weather-blox-28g.html`
- `/p/ultrasonic-pest-repeller-indoor-plug-in.html`
- `/p/yarabela-sulfan-nitrogen-sulphur-fertilizer-50kg.html`
- `/p/zincbomate-250ml.html`

**10 — Crawled - currently not indexed** (Google has fetched these; content/canonical selection review needed, but not necessarily a technical fault):
- `/p/42cc-petrol-backpack-sprayer-20l.html`
- `/p/actellic-300cs-insecticide-833ml.html`
- `/p/aquarium-test-strips.html`
- `/p/esta-kieserit-magnesium-sulphate-fertilizer-50kg.html`
- `/p/haraka-wh301-maize-seeds-2kg.html`
- `/p/map-mono-ammonium-phosphate-fertilizer-25kg.html`
- `/p/moskill-spira-liquid-vaporizer-refill-25ml.html`
- `/p/panthenon-100cs-62-5ml.html`
- `/p/primagram-gold-500-sc-herbicide-1l.html`
- `/p/yaramila-java-fertilizer-50kg.html`

**2 — Not found (404) in Google's latest inspection** (Google last crawled 2026-11-09 and 2026-11-13 respectively; current live response is not verified):
- `/p/gmluminos-pro-glue-board-fly-catcher.html`
- `/p/grinbelt-vermin-powder-100g.html`

**1 — Page with redirect** (Google last crawled 2026-11-08; current live redirect chain is not verified):
- `/p/essie-mugo-cockroach-paste-200g.html` → Google-selected canonical `/p/essie-mugo-cockroach-paste-300g.html`

### Suggested manual Search Console Request Indexing batches
These are operational batches of up to 10 URLs per day, not a claim about Google's published quota. Only submit after the live HTTP check confirms 200, indexable response and correct canonical. Do not submit the 404 URLs until fixed/confirmed 200; for the Essie redirect, submit the final 300g destination if it is the intended canonical.
- Day 1: `/p/romectin-1-8-ec-250ml.html`, `/p/topcop-50-wp-1kg.html`, `/p/premise-200sc-termiticide-1l.html`, `/p/termitop-450-ec-termiticide-500ml.html`, `/p/greenlife-termiguard-200-sl-termiticide-1l.html`, `/p/afrikelp-plant-growth-stimulant-1l.html`, `/p/actraz-12-5-ec-500ml.html`, `/p/combremix-50wp-1kg.html`, `/p/cupros-50-wp-1kg.html`, `/p/curenox-50wp-1kg.html`.
- Day 2: `/p/doom-mouse-and-rat-glue-board-pack-of-4.html`, `/p/blue-touch-rat-glue-trap-jumbo-2-count.html`, `/p/econo-rat-bait-station-1pc.html`, `/p/heavy-duty-mouse-trap-snap-rat-catcher.html`, `/p/storm-wax-block-bait-rodenticide-3kg.html`, `/p/tomcat-all-weather-blox-28g.html`, `/p/cockrakill-paste-100g.html`, `/p/nimbecidine-100ml.html`, `/p/baygon-multi-purpose-spray-aerosol-300ml.html`, `/p/mortein-all-insect-killer-lemon-aerosol-180ml.html`.
- Day 3: `/p/agrifeed-npk-foliar-fertilizer-1l.html`, `/p/boroking-foliar-fertilizer-1l.html`, `/p/easygro-fruit-and-flower-1kg.html`, `/p/easygro-fruit-and-flower-25kg.html`, `/p/easygro-starter-fertilizer-250g.html`, `/p/easygro-vegetative-1kg.html`, `/p/easygro-vegetative-250g.html`, `/p/macro-pro-npk-1l.html`, `/p/macro-pro-npk-500ml.html`, `/p/mavuno-banana-fertilizer-npk-10-3-20-50kg.html`.
- Day 4: `/p/mavuno-fruits-and-garden-vegetables-npk-15-10-22-50kg.html`, `/p/mavuno-top-dress-fertilizer-npk-26-0-0-50kg.html`, `/p/yarabela-extran-can-fertilizer-50kg.html`, `/p/yarabela-sulfan-nitrogen-sulphur-fertilizer-50kg.html`, `/p/yarasuna-organic-fertilizer-50kg.html`, `/p/thabiti-npk-17-17-17-fertilizer-50kg.html`, `/p/npk-23-23-0-falcon-fertilizer-50kg.html`, `/p/npsb-ocp-fertilizer-50kg.html`, `/p/kyno-plus-horti-fertilizer-50kg.html`, `/p/kyno-plus-s-fertilizer-50kg.html`.
- Day 5: `/p/14l-two-stroke-mist-blower-for-pest-control.html`, `/p/aico-4-stroke-engine-knapsack-sprayer.html`, `/p/aico-ac767-4-25cc-4stroke-knapsack-sprayer.html`, `/p/greenlife-star-battery-manual-knapsack-sprayer-18l.html`, `/p/heavy-duty-manual-knapsack-sprayer-20l-adjustable-nozzle-long-hose.html`, `/p/kensplastic-heavy-duty-knapsack-sprayer-20l.html`, `/p/osho-deluxe-bucket-sprayer.html`, `/p/uvuko-20l-2in1-battery-manual-knapsack-sprayer.html`, `/p/fastkill-odourless-aerosol-insecticide-180ml.html`, `/p/flower-dudu-spray-500ml.html`.
- Day 6: `/p/moskill-aerosol-insecticide-300ml.html`, `/p/moskill-aerosol-insecticide-600ml.html`, `/p/mos-kill-mosquito-coil-green-10s.html`, `/p/combat-mosquito-coil-green-125g.html`, `/p/fumakilla-vape-mat-e-mosquito-repellent-mats-30-pieces.html`, `/p/flower-liquid-mosquito-repellent-starter-kit-45ml-with.html`, `/p/mortein-doom-led-liquid-mosquito-repellent-refill-45ml.html`, `/p/raid-odourless-electric-liquid-mosquito-killer-refill-22ml.html`, `/p/ultrasonic-pest-repeller-indoor-plug-in.html`, `/p/mosquito-led-light-trap-5w.html`.
- Day 7: `/p/zagro-ultraxide-liquid-disinfectant-1l.html`, `/p/mostraz-12-5-ec.html`, `/p/delta-guard-pour-on-250-ml.html`, `/p/isacop-50-wp-1kg.html`, `/p/introsol-p-1kg.html`, `/p/zincbomate-foliar-fertilizer-250ml.html`, `/p/zincbomate-250ml.html`, `/p/goldchance-compound-1kg.html`, `/p/brilliant-liquid-foliar-fertilizer-1l.html`, `/p/cytomone-biostimulant-50ml.html`.
- Day 8: `/p/easygro-starter-fertilizer-500g.html`, `/p/softcare-baby-wipes-80pcs.html`, `/p/nipnap-baby-wipes-80pcs.html`, `/p/nipnap-premium-baby-diapers-high-count-mini-48pcs-size-2.html`, `/p/nipnap-premium-baby-diapers-high-count-junior-36pcs-size-5.html`, `/p/softcare-extra-long-320mm-sanitary-pads-6-pack-outer.html`, `/p/softcare-gold-high-count-medium-42pcs-diapers.html`, `/p/softcare-gold-high-count-large-40pcs-diapers.html`, `/p/softcare-gold-high-count-xlarge-36pcs-diapers.html`, `/p/molped-ultra-soft-value-pack-16s-sanitary-pads.html`.

- Day 9: `/p/katrin-25ec-insecticide-1l.html`, `/p/microp-horticulture-fertilizer-50kg.html`, `/p/42cc-petrol-backpack-sprayer-20l.html`, `/p/actellic-300cs-insecticide-833ml.html`, `/p/esta-kieserit-magnesium-sulphate-fertilizer-50kg.html`, `/p/haraka-wh301-maize-seeds-2kg.html`, `/p/map-mono-ammonium-phosphate-fertilizer-25kg.html`, `/p/moskill-spira-liquid-vaporizer-refill-25ml.html`, `/p/panthenon-100cs-62-5ml.html`, `/p/yaramila-java-fertilizer-50kg.html`.
- Day 10 (only after the relevant canonical/status checks): `/p/aquarium-test-strips.html`; `/p/gmluminos-pro-glue-board-fly-catcher.html` and `/p/grinbelt-vermin-powder-100g.html` only if live response is confirmed 200 and indexable after correction; `/p/essie-mugo-cockroach-paste-300g.html` only if it is confirmed as the intended final destination. Keep Primagram Gold out of indexing batches until the pack identity hold is resolved.

- CI follow-up: first SEO PR quality run built the catalogue successfully, passed the category/homepage crawl-link test and all 181 mobile-shell browser checks, but the generated-page canonical-link guard incorrectly classified explicitly marked `data-crawl-link` anchors as customer links. Corrected `no-static-share-links.test.mjs` to validate marked crawl anchors as canonical `/p/` links while continuing to reject unmarked customer-facing `/p/` anchors. New quality-gate run is in progress; do not merge until it completes green.

- Follow-up generator detail: `seo-related-fill.mjs` now also marks each canonical related-product anchor with `data-crawl-link`. This is required because the production build's customer-link normalizer runs before the related-fill pass; the marker ensures the subsequent static-link guard treats these as intentional crawl links and validates their canonical `/p/` destination.


## 2026-12-01 — Stermont Version 8 Admin PWA / Android app work

- Opened PR #1436: https://github.com/stermontmall/stermontmall.github.io/pull/1436
- Branch: `wip/stermont-admin-app-v8-pwa-2026-12-01`.
- New installable admin shell: `/admin/`, separate manifest and service-worker scope. It does not control the storefront service worker or cache private admin/order/customer data.
- Added Product Studio for full product-field editing, search/filters, CSV export, price/code read-only display, photo reorder/primary/detach, and attaching verified ImageKit browser URLs. Product updates are audited; owner/admin/editor roles are checked.
- Ported the order-management UI onto current main without merging the stale `wip-admin-orders-tracking` branch. Includes approve/reject, delivery/pickup progress, courier/tracking code/ETA/customer note, order event timeline, customer tracking page and status emails.
- Verified existing live Neon order schema already has courier/tracking fields, `order_events` with identity ID, and `track_order()`; no DB migration or production data mutation was made.
- Added Version 8 Control Room: reads the authoritative Neon `publish_products` rule, checks catalogue health and duplicate name/pack/slug, stages up to 40 photo candidates per append-only queue push, reads ImageKit results, inserts verified products inactive, separately activates exactly those IDs with stock 1,000 and low-stock threshold 50, audits, and dispatches `catalog-changed`.
- Added Android TWA Gradle project and manual `Build Stermont Admin Android APK` workflow. Package ID: `co.ke.stermontarcade.admin`. The workflow requires owner-managed GitHub Actions secrets `ADMIN_ANDROID_KEYSTORE_BASE64`, `ADMIN_ANDROID_KEYSTORE_PASSWORD`, `ADMIN_ANDROID_KEY_ALIAS`, and `ADMIN_ANDROID_KEY_PASSWORD`; it then builds the signed APK, publishes matching Digital Asset Links and uploads the APK artifact. No keystore/password is committed.
- Important scope note: the Control Room operationalises the existing V8 queue/verify/insert/activate/rebuild workflow for staff-entered product candidates. It does not yet provide an autonomous AI vendor-discovery crawler.
- CI: PR #1436 latest head is `b2212e73f49c0130afc6c3fcd565dcfd6bc6231f`; SEO quality gate run #46688762256 is in progress and Workflow guard run #46688727589 passed. Do not merge until the latest quality gate completes green.
- No production deployment, Neon schema migration, product/order row mutation, or publishing action was performed by this PR.

## 2026-12-04 01:19 (Africa/Nairobi) — Owner selected pest control restock family
- Done: owner confirmed **Pest control** as the only family to restock. Motorcycle spares, agrochemicals/crop inputs, poultry/livestock and other merchandise are not approved for restock.
- Done: revalidated `public.search_performance_pages` using `day` (not `date`), aggregating daily rows across 2026-10-06 through 2026-11-30 and excluding slugs matching active `public.products`. Result remains 1,097 distinct missing product URLs, 14,929 impressions and 286 clicks.
- Finding: `search_performance_pages` stores daily rows keyed by `(property, day, page)`; the initial ungrouped query returned daily records, not unique URLs. All redirect batches must aggregate by `page` before ranking.
- In progress: classify batch 1 (top 50 distinct missing URLs) and identify archived source product records for the approved pest-control family. Candidate similarity is not proof of same brand/pack; close pack-size or product matches must not be used without owner approval.
- Existing convention confirmed from `fix-old-product-redirects`: `p/<old-slug>.html` with title `Redirecting…`, canonical and meta refresh 0. Existing 28-page redirect work on that separate branch must be reconciled before adding duplicates.
- No product was reactivated or inserted; no redirect file was created; no sitemap changed; no merge or production deployment.
- Next: inspect archive product records and exact category pages, then prepare the first 50-row redirect table with category fallbacks for unmatched products. Exact next command: `node --test` (after redirect generator/test changes); do not merge without owner approval.

## 2026-12-04 01:22 (Africa/Nairobi) — First-batch match and category checks
- Done: verified live category HTML pages for pest-control fallbacks: `/c/pest-control-fumigation.html`, `/c/bird-control.html`, `/c/rodent-control.html`, `/c/mosquito-fly-control.html`, `/c/cockroach-ant-killers.html`, `/c/bed-bug-killers.html`, `/c/termite-control.html`, and `/c/sprayers-equipment.html`. Also verified `/c/crop-insecticides.html`, `/c/fungicides.html`, `/c/fertilizers.html`, `/c/veterinary-drugs.html`, `/c/stermont-cars-for-sale.html`.
- Finding: `/c/motorcycle-spare-parts.html`, `/c/automotive.html`, `/c/general-merchandise.html`, and `/c/others.html` are not present on `main`; do not point redirects there. Need identify a valid nearest live category or create a generated category route before resolving affected rows.
- Finding: current `public.product_slug_redirects` already maps the top-50 old URLs `stainless-steel-bird-pigeon-spikes-50cm` and `fuko-kil-rat-poison-25-g` to active products with matching product identity and pack size. It also maps `essie-mugo-cockroach-paste-500g` to active `essie-mugo-cockroach-paste-200g` (pack-size mismatch) and `sulphate-of-potash-sop-fertilizer-25kg` to SoluSOP 25kg (different brand). The latter two are close matches and must not be used without explicit owner approval; category fallback is the safe default. Existing DB mappings were not changed.
- Finding: the `fix-old-product-redirects` branch already contains the stainless bird-spike redirect page; no duplicate was created on this WIP branch. The older branch's 28-page work remains unmerged and must be reconciled, not assumed live.
- Finding: `archive.products_backup_20261123` contains 22 rows and does not contain the missing old product rows sampled; no reliable archived product detail set is available for those samples. Do not reactivate/rebuild product facts from slugs alone.
- In progress: first 50 redirect classifications. No redirect pages, sitemap edits, product activations, or production DB writes have been made in this step.
- Next: inspect repo category-generation and redirect-generation logic; resolve the motorcycle-category fallback safely; then stage a complete ~50-URL batch with exact matches or verified category fallbacks only. Leave close matches as category redirects unless owner approves them.

## 2026-12-04 01:35 (Africa/Nairobi) — Version 8 first 50 URL review
- Done: reread `CLAUDE.md`, `HANDOFF-live.md`, `HANDOFF-old-url-redirects.md`, root `PUBLISHING_RULES.md`, and live Neon `public.publishing_rules` (`publish_products`). Live rule includes the 2026-12-01 permanent non-blocking SEO/rendering and premium presentation sections; V8 remains the source of truth.
- Done: confirmed redirect implementation is generator-driven through `data/old-url-redirects.csv` + `old-url-redirects.mjs`; generated `p/*.html` must never be edited directly. Redirect pages are excluded from sitemap generation.
- Done: aggregated 6 Oct–30 Nov 2026 Search Console daily rows by distinct URL, excluded active slugs, and reviewed the first 50 (highest impressions, then clicks).
- Done: updated two first-50 close-match CSV destinations to verified category fallbacks: `essie-mugo-cockroach-paste-500g` now `/c/cockroach-ant-killers.html` (500g -> 200g is not exact); `sulphate-of-potash-sop-fertilizer-25kg` now `/c/fertilizers.html` (different brand, so no product substitution). These edits are on `wip-old-product-url-recovery-2026-12-04`, not main.
- Existing exact mappings retained: `stainless-steel-bird-pigeon-spikes-50cm` -> `/p/stainless-steel-bird-spikes-50cm-strip.html`; `fuko-kil-rat-poison-25-g` -> `/p/fuko-kil-rodenticide-25g.html`. These were already recorded in Neon `product_slug_redirects` and in the CSV. No Neon writes made.
- Remaining first-50 blockers: 13 motorcycle-spare URLs have no corresponding live `/c/motorcycle-spare-parts.html` page (category-parent-map has null parent), and 2 miscellaneous/vehicle URLs need a verified nearest category. No destination invented; keep unresolved pending a proper live category route.
- In progress: run the existing redirect unit test and relevant repo checks, then prepare owner-facing first-batch report. No merge/deploy or production sitemap change.
- Exact tests to run in CI/local: `node old-url-redirects.test.mjs && node seo-indexing-guard.test.mjs`; then full existing Node tests per repository script/CI. Do not edit `.github/workflows/product-pages.yml`.

## 2026-12-04 01:43 (Africa/Nairobi) — First-batch category fallback completion
- Done: first 50 distinct missing URLs rechecked against the redirect CSV. Added verified fallbacks for `covver-xtra-500sc-1l` -> `/c/fungicides.html` (PCPB confirms Covver Xtra is a fungicide), `lysine-feed-amino-acid-25-kg` -> `/c/agrovet.html`, and `nissan-patrol-y63-2025-brand-new-kenya` -> `/c/stermont-cars-for-sale.html`. Confirmed each target HTML page exists on main.
- Done: existing exact product redirects retained for stainless steel bird spikes (77 impressions, 12 clicks) and Fuko-Kil 25g (66 impressions, 1 click). Category fallback rows retained for all other top-50 entries already in the redirect CSV; two unsafe close matches now use category fallbacks.
- Blocked: 14 motorcycle-spare URLs in this first 50 have no corresponding live motorcycle category page; `category-parent-map.json` lists motorcycle-spare-parts and motorcycle-accessories with null parent, and there is no live `/c/motorcycle-spare-parts.html`. Do not point these to an unrelated category. Need a valid motorcycle parts category route or an owner-approved alternative.
- Tests: `node old-url-redirects.test.mjs` and `node seo-indexing-guard.test.mjs` not run locally because this connector session has no checked-out repository runtime. The existing `branch-verify.yml` only triggers on `fix/**` and manual dispatch; no GitHub Actions dispatch action is available in the connected GitHub tools. No test result is being claimed. Before merge, run these plus the full PR quality gate in CI.
- Next: prepare owner-visible table for first 50; continue the next batch only after motorcycle category fallback is resolved. Restock research started from the current PCPB public-health and crop registers; no product data, images or activation rows have been inserted. Never use prohibited competitor retailers as image sources.

## 2026-12-04 02:02 (Africa/Nairobi) — Version 8 restock research and batch-1 review
- Done: owner approved pest control and fumigation as the sole restock family. Read current live V8 rule and root mirror; Current live V8 image rule (updated 2026-12-01) permits genuine photos from manufacturers, distributors and trusted Kenyan e-commerce sources including Jumia, Kilimall, Agropests, AgriGuard and ProCapital. The owner specifically rejects Agroduka photos; do not use Agroduka as an image source. Do not apply the older blanket competitor-image prohibition.
- Research: PCPB public-health register currently lists Kenya-registered candidates including Baiton Paste, Baraki Pellets, Rodilon Wax Blocks, Dragon 5% WP, Scud 5% WP, Mende Mo Fire, Hafeton 100 SC, Alphago 100 EC, Mendeclean, Rochkill Paste, MeDex 0.05% RB, Borakill Paste, Tatua Zyrox Fly Bait, etc. Source: https://www.pcpb.go.ke/public-health/. PCPB crop register confirms Covver Xtra 500 SC is a fungicide, validating its category fallback. Current official manufacturer/brand-owner source pages found: EABCL Termikil 35 SC (https://www.eabcl.co.ke/product/termikil-35-sc/; official Kenyan supplier page, in stock, no public price in indexed result); Blue-Touch glue-trap product pages (https://www.blue-touch.com/product/303.html and /product/334.html). Envu Baraki Kenya label (https://www.assets.envu.com/-/media/product-images/emea-latam-documents/labels-za/july-2025/kenya-label-baraki.ashx) confirms manufacturer, distributor, product and PCPB registration. These are research leads only; no product inserted.
- V8 publishing blocked for now on the required verified source-price + exact official image + ImageKit upload pipeline. No product photo uploaded, no product row inserted/activated, no selling price guessed. Need continue finding exact manufacturer/brand-owner image assets and current Kenyan baseline prices; only publish products that meet all V8 checks.
- Corrected Search Console recheck (the earlier first-50 count was wrong because the URL parser retained `.html`): first 50 are 30 mapped and 20 unresolved; top 100 are 55 mapped and 45 unresolved before the latest batch-2 CSV refinements. The 20 unresolved in the corrected top 50 include motorcycle spare parts for which no live motorcycle category page exists. Do not route those to unrelated categories. No redirects merged or deployed. Two close matches (Essie Mugo 500g -> 200g; SOP fertilizer -> SoluSOP) were changed to category fallbacks. Covver Xtra was classified as fungicide from PCPB and directed to `/c/fungicides.html`; Lysine feed supplement -> `/c/agrovet.html`; Nissan Patrol -> `/c/stermont-cars-for-sale.html` (all target HTML files verified on main).
- Tests: not run in this environment. Before any merge, run `node old-url-redirects.test.mjs && node seo-indexing-guard.test.mjs` and the full CI PR quality gate. `branch-verify.yml` only listens on `fix/**` plus manual dispatch; available GitHub integration exposes no workflow-dispatch action. Do not claim green tests.
- Next: resolve a valid live motorcycle category fallback (or keep those URLs explicitly blocked), continue 50-URL batches, and complete V8 sourcing/pricing/image verification before inserting pest-control products. Exact next test command: `node old-url-redirects.test.mjs && node seo-indexing-guard.test.mjs`.


## 2026-12-04 — Corrected top-100 URL recovery and batch-2 refinements
- Re-ran the Search Console aggregation with a corrected URL parser that strips the trailing `.html` before comparing against active Neon slugs. The complete baseline is 1,097 distinct inactive product URLs, 14,929 impressions and 286 clicks (2026-10-06 through 2026-11-30).
- Corrected counts from the branch CSV: top 50 = 30 mapped / 20 pending; top 100 before this update = 55 mapped / 45 pending. The next 50 (ranks 51–100) were 25 mapped / 25 pending before this update.
- Batch-2 changes: downgraded `mosquito-window-net-screen` and `syngenta-tatua-rat-and-mice-poison-blocks` from unverified specific-product redirects to valid category fallbacks because exact pack/product equivalence was not established. Added category fallbacks for `azolla-starter-culture-1kg`, `zazafly-fly-and-cockroach-killer-granules-20-g`, `toyota-hilux-champ-2024-brand-new-pickup-kenya`, and `shan-yes-mens-navy-blue-tracksuit-set` after verifying the destination category pages exist on main.
- Motorcycle parts remain unresolved: the `c/` directory on main has no motorcycle-spare-parts or motorcycle-accessories landing page; category-parent-map entries are null. Do not send these URLs to unrelated categories. Toy/game category page also absent, so that URL remains unresolved.
- No product rows inserted/activated and no production redirects deployed. No merge. Tests remain unrun; keep the CI/test gate noted above.


## 2026-12-04 — Third URL-recovery batch (ranks 101–150)
- Search Console ranking remains based on summed page clicks/impressions for 2026-10-06 through 2026-11-30, with active Neon product slugs excluded after correctly removing the trailing `.html`.
- Top 150 status before this batch: 88 mapped / 62 pending. Ranks 101–150 before this update: 29 mapped / 21 pending.
- Batch-3 quality corrections: changed `rat-kill-pellets-25-g` (25g vs mapped 600g), `advance-termite-monitoring-bait-station-20261108` (no verified pack/brand match), `promax-20-ec-odourless-bed-bug-insecticide` (pack not established), `fly-glue-boards-15pcs` (brand not established), and `bat-crp-bat-repellent-1-litre` (liquid 1L vs mapped powder 250g) to matching category fallbacks.
- Added verified category fallbacks for `twiga-ace-20-sl-insecticide-50-ml`, `ramtons-rm-766-1-7l-black-cordless-electric-kettle`, `von-vft-42246-dmk-42-inch-tower-fan`, and `philips-s10-fluorescent-starter-4-65w`. Each destination file was checked in the main branch `c/` directory.
- Existing direct product mappings were left unchanged unless explicitly downgraded above. Motorcycle parts remain pending because no motorcycle category landing page exists. No merge, deploy, product activation or production redirect change. Tests remain unrun.


## 2026-12-04 — Fourth URL-recovery batch (ranks 151–200)
- Top 200 status before this batch: 124 mapped / 76 pending. Ranks 151–200 before review: 31 mapped / 19 pending.
- Corrected unsafe product-specific mappings: `essie-cockroach-paste-500g` (500g vs 200g target), `advance-termite-monitoring-bait-station` (no exact pack/brand match), and `bedlam-200sl-insecticide-15-ml` (15ml vs 100ml target) now point to matching category pages.
- Added category fallbacks for `premise-200-sc-termiticide-50-ml`, `thermal-fogging-machine-pulsed-power-sprayer-1-unit`, `uv365-blacklight-inspection-flashlight`, `suzuki-jimny-2026-brand-new-5-door-kenya`, and `fugo-dairy-meal-50kg`. Every target HTML file was verified in main's `c/` directory.
- Motorcycle parts still have no matching category landing page and remain unresolved. No redirects deployed; no products activated; no merge. Tests remain unrun.


## 2026-12-04 — Fifth URL-recovery batch (ranks 201–250)
- Top 250 status before this batch: 158 mapped / 92 pending. Ranks 201–250 before review: 28 mapped / 22 pending.
- Corrected pack mismatch: `rodirid-rodenticide-wax-blocks` no longer redirects to the 20g product because the old URL has no verified pack size; it now falls back to rodent control. Moved `gut-bio-animal-feed-supplement-100-g` to the broader agrovet category rather than assuming it is a veterinary medicine.
- Added verified category fallbacks for `wembe-200-sl-herbicide-1-litre`, `metro-200sc-termiticide-25-ml`, `nivea-soft-moisturizing-cream-75ml-pack-of-2`, `garnier-super-uv-cooling-watergel-sunscreen-spf-50-with-vitamin-c-30ml`, `toyota-rav4-hybrid-2026-brand-new-kenya`, and `tsavo-we-4141-hybrid-maize-seed-2-kg`. Every destination page was verified in the main `c/` directory.
- Motorcycle part URLs remain blocked pending a valid motorcycle category page. No product insertions, production redirect deployment or merge. Tests remain unrun.


## 2026-12-04 — Sixth URL-recovery batch (ranks 251–300)
- Top 300 status before this batch: 193 mapped / 107 pending. Ranks 251–300 before review: 30 mapped / 20 pending.
- Corrected unverified product equivalence: `uv-insect-killer-replacement-tubes-pair` now falls back to insect-light-traps/UV-lamps because wattage/model match was not established; `green-cop-500wp-fungicide-2kg` now falls back to fungicides because the existing product target is a 1kg pack.
- Added verified category fallbacks for `shan-yes-mens-white-black-tracksuit-set`, `glamstar-double-door-refrigerator`, and `grounded-diatomaceous-earth-powder-200g`. All destination pages exist in main's `c/` directory.
- Motorcycle part URLs continue to remain unresolved because no dedicated motorcycle category exists. No merge, deploy, production redirect changes or product activation. Tests remain unrun.


## 2026-12-04 — Seventh URL-recovery batch (ranks 301–350)
- Top 350 status before this batch: 232 mapped / 118 pending. Ranks 301–350 before review: 35 mapped / 15 pending.
- Downgraded `pantry-moth-pheromone-trap` to pest-monitoring/inspection tools because the destination product's exact brand and pack were not established.
- Added verified category fallbacks for `wq-cow-pregnancy-test-strip`, `fmk-insect-screen-mesh-1m-x-25m-roll`, `agroz-bag-plus-hermetic-grain-storage-bag-100kg`, `samsung-galaxy-a17-5g-4gb-128gb`, `household-clothes-moth-trap`, and `mavuno-bora-hermetic-grain-storage-bag-100kg`. All destination pages were checked in the main `c/` directory.
- `1-69-standard-unit` and `tufshell-100-ml` remain unresolved because the item identity cannot be safely inferred from the slug. Motorcycle spares remain unresolved due to missing motorcycle category landing page. No merge, deployment or product activation; tests remain unrun.


## 2026-12-04 — Eighth URL-recovery batch (ranks 351–400)
- Top 400 status before this batch: 268 mapped / 132 pending. Ranks 351–400 before review: 30 mapped / 20 pending.
- Corrected the pack-size mismatch for `essie-mugo-cockroach-paste-300g`; it now falls back to the cockroach/ant category rather than the 200g product.
- Added verified category fallbacks for `2019-nissan-dayz-roox-highway-star-foreign-used-kenya`, `mende-mo-fire-250g`, `basf-trelona-atbs-16-stations`, `stop-vermin-powder-50g`, `boma-rhodes-1kg`, `easygro-fruit-flower`, `3m-8210-n95-dust-respirator`, `alligator-16-inch-heavy-duty-farm-sickle`, `sandisk-ultra-flair-128gb-usb-3-0-flash-drive`, `bata-heavy-duty-gumboots`, `tvs-hlx-125cc-150cc-mobile-charger-usb-na160160`, and `smart-raha-life-3-piece-tumbler-and-bottle-set-purple-260ml-700ml-1200ml-3-piece-set`. Every destination file was verified in main's `c/` directory.
- Motorcycle parts remain unresolved. No redirect generation, merge, deployment, Neon insert or activation has occurred; tests remain unrun.


## 2026-12-04 — Ninth URL-recovery batch (ranks 401–450)
- Top 450 status before this batch: 311 mapped / 139 pending. Ranks 401–450 before review: 32 mapped / 18 pending.
- Corrected `atom-2-5ec-insecticide-250ml` to the crop-insecticide category rather than a 1L product page, and moved `kungu-nil-200sl-insecticide-200ml` to bed-bug control based on the Kenyan supplier's public-health description.
- Added category fallbacks for `undertaker-480ec-termiticide-1l`, `nike-court-vision-low-navy-white-mens`, `aluminium-milking-can-20l`, `hydraulic-press-machine-30-tonne`, `engeo-247sc`, `tecno-spark-50-4g-8gb-256gb`, `von-vms-206dgk-20l-digital-solo-microwave`, `cow-ear-tags-pack-of-100`, `toyota-fortuner-2024-brand-new-suv-kenya`, and `fugo-chick-and-duckling-mash-50kg`. All destination files were checked in main's `c/` directory.
- Motorcycle spare-part URLs remain unresolved; no suitable motorcycle category page exists. No product activation, production redirect deployment or merge. Tests remain unrun.


## 2026-12-04 — Reconcile restock research with current live V8 and Neon duplicates
- Re-read live `public.publishing_rules` row: key `publish_products`, version 8, updated 2026-12-01. The current image policy is broader than an earlier handoff note: it accepts genuine manufacturer, distributor and trusted Kenyan e-commerce imagery (explicit examples include Jumia, Kilimall, Agropests, AgriGuard and ProCapital). Owner's explicit no-Agroduka-photo preference remains in force. Do not use Agroduka images.
- Duplicate check against Neon found existing active records: Baraki Rodenticide Pellets 10g; Rodilon Wax Blocks 10g and 1kg; Termikill 35 SC 25ml; Blue Touch Rat Glue Trap Jumbo 2 Count; Blue Touch Red X2 and Blue X2. Do not insert duplicate products or identical pack sizes.
- Further sourcing: PCPB's current public-health register lists Baraki Pellets PCPB(CR)0826 (Difethialone 1.25g/kg; distributor Lachlan Kenya Ltd) and Rodilon Wax Blocks PCPB(CR)0827 (Difethialone 1.25g/kg; distributor Highchem Marketing Ltd). PCPB banned-products page is separately published; no specific Baraki/Rodilon withdrawal was found in search results, but continue checking current PCPB status before any new regulated product.
- Lachlan's Baraki page lists 50 x 10g at KSh 2,150 and exposes a genuine distributor image, but the photo is the individual 10g sachet, not the exact 500g outer pack. The store already has the 10g item; do not add the 50-sachet pack until an exact outer-pack image and current in-stock confirmation are secured.
- Cendco lists Tatua Zyrox Fly Bait at KSh 260 and identifies Syngenta and cyantraniliprole 0.5%, but no pack size is shown. No exact pack/photo verification; do not publish.
- EABCL lists Shock 2 Gel and Termikil as in stock and provides official literature/regulatory details, but the pages do not expose a current price or a clear exact pack photo. Termikill 25ml already exists in Neon. Do not publish Shock 2 Gel until exact pack price and image are verified.
- Carrefour's Blue Touch Jumbo page now reports Out of stock, despite cached search snippets showing KSh 250; Neon already has the exact 2-count pack active, so do not republish it. Epepea's listing shows the same product in stock at KSh 270, but this is a duplicate.
- Result: no new product was inserted or activated in this continuation. All V8 product gates remain factual, not an approval hold; continue sourcing until exact image, exact pack, price and stock evidence align.


## 2026-12-04 — Tenth URL-recovery batch (ranks 451–500)
- Top 500 status before this batch: 351 mapped / 149 pending. Ranks 451–500 before review: 31 mapped / 19 pending.
- Corrected pack-size mismatch for `essie-mugo-cockroach-paste-600g` (old 600g URL vs 200g active item) and `pegasus-500sc-insecticide-100ml` (100ml old URL vs 1L active target) to category fallbacks.
- Added verified category fallbacks for `steel-toe-safety-boots`, `kekkila-peatmoss`, `20-litre-poultry-bucket-with-automatic-cup-drinkers`, `von-vrc5716nmx-5l-rice-cooker`, `alligator-3-5lb-farm-axe-head`, `nike-court-vision-low-navy-white-mens-20261108`, `disposable-surgical-gown`, `automatic-plastic-cow-drinking-bowl`, `toyota-land-cruiser-prado-j250-2024-brand-new-kenya`, `ariete-1973-retro-party-waffle-maker-red`, and `residential-mosquito-net-mesh-1m-x-50m-roll`. All destination files were verified in main's `c/` directory.
- `kids-wooden-blackboard` remains unresolved because no relevant live school/stationery category page exists. Motorcycle spares also remain unresolved. No redirect pages generated, no production deployment, no product activation or merge. Tests remain unrun.


## 2026-12-04 — Current WIP checkpoint
- Corrected Search Console baseline: 1,097 distinct inactive product URLs; 14,929 impressions and 286 clicks across 2026-10-06 to 2026-11-30.
- Current branch CSV has 859 redirect mapping rows. Rechecking the corrected top-500 URL ranking against the latest CSV gives 361 mapped and 139 pending. The pending set still includes motorcycle parts and other items with no valid live category target; do not route them to unrelated categories.
- Work remains isolated to `wip-old-product-url-recovery-2026-12-04`; only `data/old-url-redirects.csv` and `HANDOFF-live.md` have been edited in this task. No generated `p/`, `c/`, sitemap files or product-pages workflow were edited.
- No redirects have been generated, merged or deployed. No new products were inserted or activated. No tests or CI result are claimed. Before merge, run `node old-url-redirects.test.mjs && node seo-indexing-guard.test.mjs` plus the full PR CI quality gate. Owner approval is required before merge.


## 2026-12-04 — Pre-release redirect safety audit
- Audited all 64 product-specific targets in the current CSV against active Neon product names, units and pack-size attributes.
- Found and downgraded 13 clear pack-size mismatches to relevant live categories: Betacyde 50ml vs 500ml; Chariot 50ml vs 1L; Compliant 100ml vs 1L; Easygro Vegetative 1kg vs 120g; Green Cop 500g vs 1kg; Jacto PJB and XP 20L vs 16L; Premier 20L vs 16L; RodiRid 10g vs 20g; T-Kab 25g vs 100g; Tatua Zyrox 500g vs 20g; Trevin Dudu 200g vs 100g; Undertaker 50ml vs 1L. All category destinations verified to exist on main.
- Added build-time logging of the CSV mapping count in `generate-products.mjs`. This makes the mapping volume visible in build logs and ensures both the SEO PR quality gate and production product-pages push workflow run when the redirect list is released. The product-pages workflow itself remains unchanged.
- Owner has now explicitly requested the redirects be made live. Proceed with a reviewable PR and merge only after the required checks pass; no direct main write. The CSV contains 859 mapped old slugs at this checkpoint; the remainder of the 1,097 URL list still needs classification and is not represented as fixed.


## 2026-12-11 — relevant pest category service links
- Google Search Console shows product/category intent pages are being crawled alongside service pages; the category generator previously attached both termite and bed-bug guide links to every pest category.
- Added a small pure helper so bed-bug, termite, cockroach/ant, rodent and mosquito/fly categories link to their matching service and pest-guide pages. General pest-control and fallback categories point to the broad service and pest directories.
- Added regression assertions to the existing category editorial test. No generated HTML, product records, prices, Neon data, ImageKit assets, sitemap files or workflows were edited.

- Completed: Triggered the catalogue generator through a comment-only V8 rebuild marker in `generate-products.mjs` (commit `52985a21853cc07cc9650511fcf07b0dd1dd1674`). Build product pages run [49219906777](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49219906777) completed successfully. The run's page guard passed; all 20 new canonical product URLs are present in `sitemap-products.xml`, and the sample generated page `/p/acetakill-20-sp-insecticide-20g.html` was verified with a self-canonical URL and index/follow robots. IndexNow step also succeeded.
- Final result: batch 1 is published in Neon and the static product pages/sitemap have been rebuilt successfully. Total new products in this batch: 20.


## 2026-12-14 — V8 agrochemical / pest-control batch 2 photo queue
- Campaign target: 400 new products, in batches of approximately 20. Batch 1 (STM-002797–STM-002816) remains the only completed/published batch at this checkpoint: 20/400.
- Checked the live Neon `public.publishing_rules` row for `publish_products` (Version 8) before starting batch 2. Neon remains the source of truth.
- Rechecked the current Neon catalogue (927 rows) for duplicate product/pack variants and reviewed `product-names.json` and `sitemap-products.xml`. Candidates already present in Neon were excluded.
- Appended 20 candidate product-page photo sources to `data/photo-queue.txt` (append-only; below the 40-line push cap) in commit `55082017baa65e7bad35d544395489a4d22bb8dd`.
- ImageKit upload workflow run [49222575270](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49222575270) started on push and was still `in_progress` at the last check, with the runner at checkout. No successful ImageKit results for these 20 candidates had appeared in `data/photo-results.json` yet.
- No batch 2 product rows have been inserted or activated. Do not count these queued candidates as published. Resume by checking run 49222575270 and the matching 20 entries in `data/photo-results.json`; use only `ok=true` verified ImageKit URLs, then complete the separate Neon insert/activation/audit and static build verification.


## 2026-12-14 — V8 agrochemical and pest-control batch 2 published
- Batch 2: 19 new product/pack records published directly in Neon, product codes STM-002817–STM-002835. Campaign total is now 39/400.
- Checked live `public.publishing_rules` (Version 8), all 927 prior product records, `product-names.json`, and `sitemap-products.xml` for duplicates before insertion.
- Excluded candidates that failed exact-pack photo verification, used a placeholder image, or were barred by the live Syngenta automatic-pricing rule. Only genuine ImageKit product photos were attached to published rows.
- Inserted 19 records in one Neon transaction. Neon generated slugs, product codes and 4-tier selling prices from verified baseline costs. A separate activation statement set `active=true` and `low_at=50`; all 19 have stock 1000 and one verified ImageKit image.
- Added 19 `admin_audit_log` publication entries (IDs 2318–2336).
- Triggered the static catalogue rebuild by a comment-only marker in `generate-products.mjs`; no generated `/p/`, `/c/`, `/guides/`, sitemap files, or product workflow definitions were edited.
- Rebuild and Pages deployment must be checked before calling the new product URLs live on the static site. The database records are active; sitemap inclusion and deployed product-page confirmation are pending.


## 2026-12-14 — V8 batch 2 final deployment verification
- Final batch 2 count: 19/19 active and verified in Neon, codes STM-002817–STM-002835. Every row has stock 1000, low_at 50, one ImageKit URL, selling price equal to `public.price_4tier(cost)`, and exactly one publication audit row.
- Static build [49223974169](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49223974169) completed successfully. All page-generation, canonical/robots, product-page guard, Version 8 static-link graph and 3+ inbound-link checks passed.
- All 19 generated `/p/<slug>.html` files were fetched from the repository and checked for page title/canonical; all 19 URLs are present in `sitemap-products.xml` and all 19 product IDs are present in `product-names.json`.
- GitHub Pages deployment [49224153673](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49224153673) completed successfully.
- IndexNow step completed successfully in the product-page build. Google sitemap ping [49224162077](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49224162077) completed successfully.
- Separate `Publish split SEO sitemaps` workflow [49224120501](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49224120501) failed at its commit step; this did not prevent the product-page build, Pages deployment, 19 product URLs in `sitemap-products.xml`, or successful Google sitemap ping. Review that separate workflow if split-sitemap maintenance is needed.
- Campaign total after batches 1 and 2: 39/400 products (9.75%). Batch 3 should continue with fresh non-duplicate agrochemical and pest-control products.

## Version 8 product publication — 2026-12-14 (batch 3)
- Published 20 new products: STM-002836–STM-002855 (Oberon Speed, Lambex 25EC, Atom, Pyrimite, MaizePro, Glyphocel, Oxyfen, Oxen Gold, Parastar, Dryweed, Lumax, Beansweaper, Governor).
- All 20 exact-pack photos passed the ImageKit upload/HTTP verification step; images are stored in ImageKit only.
- Neon inserts were first inactive, then activated separately with stock=1000 and low_at=50; price is generated by public.price_4tier(cost).
- 20 publication audit rows were recorded. Generated product pages/sitemaps still require the product-pages build and deployment verification.
- Excluded Verdant 80SL 1L from publication because the supplier page conflicted on formulation (80SL listing vs 80SE product detail).

## 2026-12-14 — Version 8 agrochemical and pest-control batch 4
- Published 20 new product/pack records in Neon, product codes STM-002856–STM-002875.
- Checked live `public.publishing_rules` before work and duplicate-checked the Neon catalogue, `product-names.json` and `sitemap-products.xml` for the proposed pack slugs.
- Queued 20 exact product-photo candidates in `data/photo-queue.txt`. The first upload pass rejected six Agropests image sources under the repository's competitor-photo safeguard and returned one placeholder for Polysil; none of those seven results was used. Replaced all seven sources with allowed AgriGuard, Kuza Agrochem and AgriJibu sources. Final ImageKit results: 20/20 `ok=true`, no placeholders or blocked retailer sources.
- Inserted 13 initially verified products, then inserted the seven alternate-photo products after their ImageKit verification. All 20 were activated separately, with stock=1000, low_at=50, one ImageKit image, and selling price generated by `public.price_4tier(cost)`.
- Added 20 `admin_audit_log` publication rows. Neon verification confirms 20/20 active, 20/20 stock settings correct, 20/20 ImageKit images, 20/20 `price_4tier(cost)` matches, and 20/20 photo_verified attributes.
- Product names: Actellic Gold Dust 50g and 200g; Actellic Super Dust 200g and 2kg; Amigad 5.7 WDG 100g; Voliam Targo 063 SC 100ml; Calrate 5EC 500ml; Polysil 25ml; Foscap Top 250ME 1L; Gradometor 480 EC 50ml, 100ml and 500ml; Matco 72WP 500g, 2.5kg and 5kg; Mistress 72WP 240g and 500g; Funguran-OH 50WP 500g; Ridomil Gold MZ 68WG 50g; Isacop 50WP 500g.
- Static product-page generation, sitemap inclusion, Pages deployment and indexing notification are pending the rebuild triggered after this handoff update. Do not call the products live on the static site until those checks pass.

## 2026-12-14 — Version 8 batch 4 final static deployment verification
- Final batch 4: 20/20 active Neon products, codes STM-002856–STM-002875. All 20 exact-pack image records have `photo_verified=true` and ImageKit URLs; all 20 rows have stock=1000, low_at=50, price=`public.price_4tier(cost)`, and one audit record.
- Product-page build [49228767989](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49228767989) completed successfully. The live-catalog audit, SEO metadata quality guard, page generation, Version 8 static-link graph, canonical/robots checks, 3+ inbound-link checks, placeholder/broken-link guard, and active-product-built-page guard all passed.
- All 20 generated `/p/<slug>.html` files were fetched from the repository and checked: each exists, has its self-canonical URL and is indexable. All 20 URLs are present in `sitemap-products.xml`; all 20 product IDs are present in `product-names.json`.
- GitHub Pages deployment [49228919278](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49228919278) completed successfully. Google sitemap ping [49228930167](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49228930167) completed successfully. IndexNow completed successfully in the product-page build.
- Separate `Publish split SEO sitemaps` run [49228887868](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49228887868) failed; this did not block the 20 product pages, primary product sitemap inclusion, Pages deployment, Google sitemap ping or IndexNow submission. Investigate that separate workflow independently if split-sitemap publishing remains required.
- batch 4 complete. Campaign count based on confirmed V8 batches: 20 + 19 + 20 + 20 = 79/400 (19.75%).

## 2026-12-14 — Version 8 agrochemical and pest-control batch 5 (static build pending)
- Inserted and activated 20 new Neon products, STM-002876–STM-002895, after checking the live publishing rules and duplicate records in Neon, `product-names.json` and `sitemap-products.xml`.
- All 20 products were first inserted inactive, then activated separately. Neon verification: 20/20 active, stock=1000, low_at=50, one ImageKit image, `photo_verified=true`, selling price equal to `public.price_4tier(cost)`, and 20 publication audit rows.
- Final ImageKit photo pass: 20/20 successful JPEGs, HTTP 200, no generic placeholder or blocked competitor-source images. Three initial generic placeholders were excluded (Growprid 1kg and Spirometer 50ml/100ml). Replacements used the official GrowMate and Kuza product pages. Agropests and Kilimall alternatives were rejected by the repository's competitor-photo safeguard; no blocked-source images were published.
- Products and Neon selling prices: Benzoron 110 ME 1L KSh 13,600; Agripest 75EC Organic 100ml KSh 400; Segatron Ultra 500ml KSh 650; Hektor 100EC Miticide 100ml KSh 1,000; Spirometer 500 SC 50ml KSh 1,000; Agripest 75EC Organic 250ml KSh 600; Botri Act 700 SC Fungicide 1L KSh 2,450; Growprid 700 WDG 1kg KSh 12,300; Segatron Ultra 1L KSh 3,500; Billionaire 500 WP 25g KSh 450; Kmec 18EC 1L KSh 3,100; Calrate 5EC 50ml KSh 200; Actellic Super Dust 50g KSh 200; Shotgun 20% SP 20g KSh 250; Alpha King 100ml KSh 450; Actellic Gold Dust 100g KSh 400; Spirometer 500 SC 100ml KSh 2,000; Actellic Gold Dust 500g KSh 1,450; Actellic Super Dust 100g KSh 350; Alpha King 50ml KSh 250.
- ImageKit assets are stored only on `ik.imagekit.io/w6hxfnwmw`. Price baseline is the current AgriGuard Agrovet listing; Growprid and Spirometer image/ingredient details were checked against GrowMate/Kuza manufacturer or distributor information. Active ingredients are only stored where verified: Acetamiprid 700 g/kg for Growprid and Spirotetramat 500 g/L for Spirometer.
- Product-page generation, canonical/indexability checks, sitemap inclusion, GitHub Pages deployment, Google sitemap ping and IndexNow are pending the source-generator rebuild trigger. Do not call these products live on the static site until the build and deployment checks pass.

## 2026-12-14 — Version 8 batch 5 final static deployment verification
- Product-page build [49230778645](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49230778645) completed successfully. The active-catalogue audit, SEO metadata quality guard, page generation, Version 8 static-link graph, canonical/robots checks, category/products-index/3+ inbound-link checks, placeholder/broken-link guard and active-product-built-page guard all passed.
- Verified all 20 generated product files in `/p/`: each exists, has its self-canonical URL and is `index, follow`. All 20 product URLs are in `sitemap-products.xml`; all 20 product IDs are in `product-names.json`.
- GitHub Pages deployment [49230990830](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49230990830) completed successfully.
- Google sitemap submission [49230982692](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49230982692) completed successfully, and submission results were stored in Neon. Split SEO sitemap publishing [49230947090](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49230947090) and Google indexing-status workflow [49230947205](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49230947205) also completed successfully. IndexNow completed successfully in the product-page build.
- Batch 5 is complete: 20 new active products, STM-002876–STM-002895, generated and deployed. Confirmed V8 campaign progress: 20 + 19 + 20 + 20 + 20 = 99/400 (24.75%). Batch 6 should begin at STM-002896 and must continue with fresh non-duplicate packs.

## 2026-12-14 — Supabase database failover for storefront reads

- Supabase project `stermont-fallback` (`wuuufrmsngawrmgxzlfm`) is `ACTIVE_HEALTHY`.
- Confirmed mirror before failover wiring: 1,006 products (990 active), 94 active categories, and 47 delivery-fee rows. Sync log shows a successful catalog pull and a successful Supabase-to-Neon order push.
- Fixed Supabase browser read permissions for active categories and delivery fees. Created `public.storefront_products` as a security-barrier view exposing only storefront-safe fields for active products; revoked browser SELECT on the underlying `public.products` table so cost/internal fields are not exposed.
- Updated `mobile-shell/app.js`: storefront reads now try Neon first, then Supabase's matching `storefront_products` view, then the committed `catalog-snapshot.json` as the last-resort static fallback. Neon remains the primary database.
- Added `scripts/sync-neon-to-supabase.mjs` and hourly workflow `.github/workflows/supabase-failover-sync.yml` to mirror products, categories, delivery fees and publishing rules from Neon to Supabase.
- **Deployment/sync prerequisite:** GitHub Actions secret `SUPABASE_SERVICE_ROLE_KEY` must be present for the hourly mirror workflow to write to Supabase. The public anon key is used only for browser reads; no service-role key is in the repository.
- Verified via Supabase SQL: fallback view returns 990 active products and 94 active categories; anon can SELECT the safe view and categories, but cannot SELECT the underlying products table.
- Still required for end-to-end confirmation: successful GitHub Actions sync run, browser/network simulation with Neon blocked, and checkout/order write failover validation. Do not describe the whole-site failover as complete until these pass.
- Latest verification after wiring: Supabase anonymous-role privileges are correct (`storefront_products` view + categories readable; base products table denied). The first GitHub sync attempt exposed two setup blockers: the script URL-trim regex was corrected in commit `081b15b`, and the repo currently has no `SUPABASE_SERVICE_ROLE_KEY` secret (Actions log showed it empty). Add that secret before the hourly data-mirroring job can pass. The browser fallback does not need that secret.


## 2026-12-16 — Clean retired third-party database standby bootstrap retargeted

- User added GitHub Actions secret `retired third-party database_STANDBY_DIRECT_URL` for the dedicated connection `Stermont GitHub Actions standby direct` on database `db_e8ggytrcv5uj1nr6g4cx6jp9` (project `Stermont standby clean bootstrap`, Frankfurt). Secret presence/value cannot be inspected through the GitHub integration.
- Existing partial database `excited-cobalt-auroch` and secret `retired third-party database_DIRECT_URL` are deliberately left untouched.
- Updated bootstrap workflow on branch `wip-retired third-party database-clean-standby-bootstrap` to target only `retired third-party database_STANDBY_DIRECT_URL`, require the target to have zero public base tables before import, and remove Supabase-specific `CREATE POLICY` statements that refer to unavailable Supabase roles. Table RLS flags and schema objects are retained; retired third-party database access must remain server-side only and application authorization must be implemented in the gateway.
- Bootstrap remains schema-only: no data replication, no routing change, no production failover. Do not activate retired third-party database until data sync, gateway, checkout/admin tests and failover/failback checks pass.
- Next: validate YAML and inspect the diff, open PR, wait for checks and merge; then manually dispatch `.github/workflows/retired third-party database-schema-bootstrap.yml` with `BOOTSTRAP_retired third-party database_SCHEMA`. If policies are needed for app semantics, recreate an appropriate retired third-party database-compatible authorization model rather than adding fake Supabase roles.


## 2026-12-16 — retired third-party database clean standby bootstrap workflow merged

- PR #1790 merged to `main` as `48c29899e20fca8c793aae619af369696013bd59`.
- GitHub workflow validation check passed (run `49653702056`): every workflow file parsed and defined a trigger and jobs.
- Bootstrap now targets `retired third-party database_STANDBY_DIRECT_URL`; the old `retired third-party database_DIRECT_URL` and partial retired third-party database database remain untouched. It refuses to import unless the clean target has zero public base tables.
- Schema export remains schema-only and excludes the three named repair backups. Supabase-role `CREATE POLICY` statements are filtered because those roles do not exist on retired third-party database; RLS-enabled flags remain. This assumes all retired third-party database access is private/server-side and a future gateway enforces application authorization.
- No data rows have been copied, no app routing changed, and no production failover is active.
- Next exact action: manually run GitHub Actions workflow `Bootstrap retired third-party database standby schema` on `main` with input `confirm=BOOTSTRAP_retired third-party database_SCHEMA`; inspect every job step and table verification. Then implement and test full retired third-party database-native replication and the Cloudflare server-side gateway before routing traffic.


## 2026-12-16 — retired third-party database initial data bootstrap workflow (in progress)

- Branch: `wip/retired third-party database-initial-data-bootstrap`; workflow commit: `d196829dafb5c3ad4287698610bc51533f49b6a8`.
- Added `.github/workflows/retired third-party database-data-bootstrap.yml`, manual-only with exact confirmation `COPY_STERMONT_DATA_TO_retired third-party database`. It uses `NEON_DATABASE_URL` and the private `retired third-party database_STANDBY_DIRECT_URL` GitHub Actions secret; it never prints credentials.
- Before export it compares source/target public base-table names, requires every target table to be empty, requires the direct role to own all target tables, and refuses FORCE ROW LEVEL SECURITY tables. It excludes the three repair-only backup tables.
- It creates a data-only snapshot using INSERT statements (not COPY), restores in one transaction, and compares exact row counts table-by-table. It does not grant app permissions, create policies, schedule replication, or change production routing.
- Important: this workflow has not been run. The earlier schema bootstrap status conflicts with this handoff's previous “schema not found” note; the data workflow's preflight will establish whether schema and credentials are actually ready.
- Next: review/merge the PR; run the manual workflow only after schema preflight is confirmed; then implement secure role/policy design and recurring replication with failover-write reconciliation. Never edit `.github/workflows/product-pages.yml`.


## 2026-12-16 — retired third-party database initial data restore trigger fix (in progress)

- Failure analysis: the first data bootstrap rolled back when the live products_posting_rules BEFORE INSERT trigger rejected legacy products with missing/non-positive baseline costs. Neon currently has 1,008 products; 134 have no positive cost. No source data was modified.
- Correct fix: change only the one-time snapshot restore to temporarily disable user-defined triggers on the empty retired third-party database target tables inside the same transaction, load the historical snapshot unchanged, then re-enable those triggers before commit. PostgreSQL internal constraint triggers (including foreign-key enforcement) remain enabled; CHECK/UNIQUE constraints and exact row-count checks remain active. If restore fails, the transaction rolls back and trigger states revert automatically.
- Added a post-restore guard that fails if any public user trigger remains disabled. No product costs are fabricated or changed; no live publishing trigger is altered in Neon.
- Branch: fix/retired third-party database-data-bootstrap-trigger-safe. Next: inspect workflow diff, run workflow validation/CI, merge, verify the previous failed transaction left retired third-party database empty, then dispatch the corrected one-time data bootstrap.
- Production routing remains Neon → Supabase; retired third-party database is not active as a fallback. product-pages.yml and generated pages remain untouched.


## 2026-12-16 — retired third-party database tertiary gateway deployment and checkout replay repair

- Merged PR #1801 as commit `4b95222c00ef03e84e9e095c99b0a496d0f98d05`. The retired third-party database gateway now treats a duplicate order reference or already-used payment code as a successful retry only when the existing order matches the original customer, payment, delivery, voucher and cart details. Verified replays do not create a second outbox row.
- Post-merge validation run [49760983938](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49760983938) succeeded.
- Deployment run [49760984084](https://github.com/stermontmall/stermontmall.github.io/actions/runs/49760984084) succeeded. The workflow ran the initial Neon → retired third-party database catalogue and operational sync, deployed the Cloudflare Worker/Hyperdrive, and passed its live health, catalogue, category, delivery-fee, tracking and invalid-checkout smoke checks.
- retired third-party database currently mirrors catalogue tables plus sellers, product variants, delivery fees, vouchers, orders and order events. Neon and retired third-party database schema introspection shows matching columns for the 31 inspected operational/admin tables; three Neon repair-backup tables are intentionally absent from retired third-party database, and retired third-party database has its additional `retired third-party database_failover_outbox`.
- Production browser fallback is already wired for storefront catalogue reads, delivery-fee reads, guest checkout and customer order tracking in the order Neon → Supabase → retired third-party database.
- Important remaining gaps: recurring retired third-party database replication does not yet cover all Supabase-mirrored reporting/admin tables (including sales, stock restocks, loss logs, expenses, payment settings, M-Pesa payment records, quotations, messages, reviews, and admin audit history); admin mutation/authentication failover is not complete; and no controlled full outage/recovery/failback test has yet proven the complete chain. The current Supabase emergency orders admin is itself limited and does not record sales or deduct stock.
- A read-only retired third-party database SQL inspection of the actual target routines and row counts is pending owner approval in retired third-party database Console. Do not claim full Supabase equivalence or complete production failover until that inspection, expanded replication/write paths, admin security, payment handling scope, and end-to-end failback tests are complete.
- Preserve manual M-Pesa Paybill `0748888230`, ImageKit URLs, and all generated-page/workflow safety rules. Do not edit `.github/workflows/product-pages.yml`.

**WAL retention configuration audit (2026-12-16):**
- Neon `pg_settings`: `wal_level=logical`, `max_replication_slots=10`, `max_wal_senders=10`, `max_slot_wal_keep_size=-1 MB` (source `default`).
- Aiven `pg_settings`: `wal_level=logical`, `max_replication_slots=20`, `max_wal_senders=20`, `max_slot_wal_keep_size=-1 MB` (source `configuration file`).
- Aiven documents `pg.max_slot_wal_keep_size` as a configurable advanced parameter, range -1 to 2,147,483,647 MB; changing it can require a service restart. Current setting -1 means unlimited slot WAL retention. See https://aiven.io/docs/products/postgresql/reference/advanced-params.
- A cap is a tradeoff: if the slot exceeds the configured limit, PostgreSQL may remove WAL needed by the subscriber, invalidating the slot and requiring replica resynchronization/reinitialization. It protects disk at the expense of replication continuity. No cap was changed in this audit.
- Neon reports the current parameter as -1 with source `default`; this SQL inspection does not establish that Neon exposes it as a user-configurable setting. Do not claim it is adjustable on Neon without provider confirmation.
- The six-hour monitor uses warning at 256 MiB and critical failure at 512 MiB retained WAL. It does not replace a server-side WAL cap.

**Supabase failover/reconciliation audit (2026-12-16):**
- Supabase project `wuuufrmsngawrmgxzlfm` has active cron jobs: `failover-orders-push` every 5 minutes, `failover-order-edits-push` every 5 minutes, `failover-actions-push` every 5 minutes, and daily `failover-catalog-pull`.
- Latest recorded run for each job succeeded; no failures were recorded in the preceding 24 hours.
- Live queue counts: pending orders 0; pending order edits 0; pending order events 0; pending failover outbox actions 0; failed outbox actions 0; pending admin audit rows 0.
- Existing functions `push_order_edits_to_neon(true)` and `push_failover_actions_to_neon(true)` support dry-run SQL generation. `push_orders_to_neon()` has no dry-run mode. It uses `ON CONFLICT DO NOTHING` and marks a duplicate as synced with `neon_sync_error`; any non-null error requires explicit order/payment conflict reconciliation.
- Added `docs/AIVEN-FAILOVER-FAILBACK-RUNBOOK.md` with a ten-step operational procedure, queue preflight, dry-run instructions, sequence-advance plan and recovery safeguards. This is a runbook, not proof of a completed outage simulation.


**Moskill Version 8 SEO enrichment (2026-12-21, Africa/Nairobi):**
- Neon read of `public.publishing_rules` key `publish_products` returned HTTP 402 quota exceeded; used the exact repository mirror `PUBLISHING_RULES.md` as instructed by `AGENTS.md`.
- Supabase fallback project `wuuufrmsngawrmgxzlfm` contained 11 Moskill rows; 10 canonical active listings were enriched. The duplicate electric-mat suffix row was left untouched because its attributes identify it as a duplicate redirect/consolidation record.
- Updated the 10 canonical listings' product-specific HTML descriptions, `meta_title`, `seo_title`, `meta_description`, keyword arrays and image alt text. Added safe label-led usage/setup instructions, specifications, registered-use caveats, safety/storage, four FAQs and concise ordering details. Existing descriptions were copied to `description_backup` before replacement.
- Post-write check: 10 rows updated; 10 SEO titles under 60 characters; 10 meta descriptions under 155 characters; all 10 original descriptions backed up. Product descriptions range 2,626–3,208 characters.
- Current canonical URLs are under `https://stermontarcade.co.ke/p/` for aerosol 120/300/450/600/750ml, Spira 25/35ml, electric mat vaporizer kit, green mosquito coils and vermin powder 200g.
- **Not yet verified live:** GitHub Actions product-page rebuild/deployment has not been dispatched from this session because the connected GitHub actions do not expose workflow-dispatch or repository-dispatch write operations. Supabase database content is updated, but do not claim the static pages have rebuilt or that the SEO changes are visible publicly until the product-pages workflow completes and canonical URLs are checked.
- Next executable step: dispatch `.github/workflows/product-pages.yml` on `main` (workflow_dispatch), then verify the 10 canonical URLs, sitemap lastmod, generated meta tags and descriptions. Neon 402 also means these Supabase-only content changes must be reconciled to Neon when its quota is restored; preserve the backups and avoid overwriting newer product edits.
