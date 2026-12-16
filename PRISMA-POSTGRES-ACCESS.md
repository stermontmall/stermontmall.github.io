# Prisma Postgres access and failover constraints

Updated: 2026-12-16

## Provider limitation

Prisma Postgres does not support custom PostgreSQL roles. Its connection credentials have full database access; separate connection strings cannot be restricted to read-only, specific tables, schemas, or roles. Attempts to create roles or grant/revoke privileges fail with restricted-superuser errors.

Therefore this repository must not attempt to create a `prisma_application` role, grant column-level privileges, or rely on database-enforced RLS as a security boundary on Prisma Postgres.

## Required application security boundary

- Keep every Prisma connection string in server-side secrets only.
- Never put Prisma credentials in browser JavaScript, static HTML, public environment variables, or client-visible API responses.
- Route all Prisma access through a trusted server-side API/service.
- Expose explicit allowlisted storefront read operations; reject arbitrary SQL and all client-requested mutations.
- Validate and authorize every request server-side. Admin identity must come from verified authentication, never a client-supplied user ID or role.
- Keep operational writes on the existing Neon → Supabase paths until a separate, tested write/failover design is approved.
- Do not describe Prisma as read-only at the database credential level. Read-only is an application-layer policy only.

## Current rollout status

- Prisma schema bootstrap and initial data import completed.
- The attempted database-role/RLS workflow failed because Prisma Postgres rejects GRANT/REVOKE for its restricted superuser connection. That workflow is retired.
- No Prisma gateway, ongoing replication, production routing, or end-to-end failover has been deployed or verified.
- Neon → Supabase remains the only active production failover.

## Verification required before production use

1. Gateway tests prove only allowlisted reads can be called and no raw SQL is accepted.
2. Browser bundle/network inspection confirms no Prisma credential is exposed.
3. Replication covers required catalog and operational records with conflict/outbox preservation.
4. Read failover, write protection, recovery, and failback tests pass.
5. Production routing changes only after explicit review and end-to-end verification.


## Tertiary storefront gateway implementation (in progress)

- Branch: `wip/prisma-tertiary-failover`.
- Added a Cloudflare Worker gateway under `prisma-gateway/`. It serves only GET requests for `/rest/v1/storefront_products` and `/rest/v1/categories`, with strict column/filter/order/pagination allowlists and parameterized SQL. It never accepts arbitrary SQL or writes. Product rows are filtered to `active = TRUE`; category rows to `active = TRUE`; the stock field is reduced to a boolean-like 0/1 value. Cost and administrative columns are not in the projection.
- Product detail lookup supports the existing mobile-shell `id=eq.<id>` request; variant-group and slug/id deep-link filters are also explicitly allowlisted.
- Gateway uses a Cloudflare Hyperdrive binding named `HYPERDRIVE` to connect to Prisma Postgres. The Hyperdrive ID is intentionally a deployment prerequisite and must be supplied in `prisma-gateway/wrangler.jsonc`; do not replace it with a guessed ID or put the database URL in source/config.
- GitHub Actions workflow currently runs query allowlist tests and a Wrangler dry-run. It does not deploy, alter storefront routing, or write to Prisma.
- Prisma Postgres still has full-access credentials; the gateway's GET-only allowlist is an application-layer boundary, not database-level read-only enforcement. Only a server-side secret may be bound to Hyperdrive.
- This gateway alone does not activate failover. Remaining prerequisites: create Hyperdrive using the clean standby direct URL; deploy and verify health/read endpoints; add recurring conflict-safe Neon-to-Prisma replication for the live catalogue and other required tables; then add Prisma as the third read fallback and test Neon outage, Supabase outage, Prisma outage, recovery, and failback. Checkout/order writes remain on the existing Neon → Supabase path until their separate Prisma write semantics and outbox reconciliation are proven.
- No production app routing, database rows, generated pages, Supabase sync, or `.github/workflows/product-pages.yml` changed.

### Read-catalogue replication

- Added `prisma-gateway/scripts/sync-catalog.mjs` and `.github/workflows/prisma-catalog-sync.yml` to mirror the complete `public.categories` and `public.products` rows from Neon into Prisma every 15 minutes, on the existing `catalog-changed` repository event, or manually.
- The script checks the exact expected column layouts before writing, reads Neon in a repeatable-read snapshot, upserts parent categories before child categories and products afterward, and verifies source-to-target row fingerprints plus active-row counts before commit.
- On the Prisma target only, it temporarily disables user triggers on the two catalogue tables inside one transaction because the historical product posting trigger rejects imported legacy rows. It refuses to proceed if any user trigger is already disabled, keeps internal FK triggers and table constraints enabled, re-enables user triggers before commit, and verifies none remain disabled. Failure rolls back the whole target transaction.
- Extra target rows absent from Neon are deactivated rather than deleted. Product/seller FK mismatches or schema drift fail the sync closed.
- This sync mirrors the storefront catalogue only; it does not mirror orders, payments, finance, inventory, admin identities or outbox events. It does not enable checkout or admin failover.
- The workflow has not run yet. It will begin only after the PR is merged to `main`; the initial successful run and exact row/fingerprint verification are required before enabling Prisma in the browser fallback.

### Automated Cloudflare deployment

- Added `prisma-gateway/scripts/deploy-worker.mjs` and `.github/workflows/prisma-gateway-deploy.yml`. After merge to `main`, the deployment workflow tests the query allowlist, provisions a Hyperdrive config named `stermont-prisma-gateway` from the protected `PRISMA_STANDBY_DIRECT_URL` secret (if it does not already exist), writes the Hyperdrive ID only to an ephemeral CI config, and deploys the Worker.
- The workflow uses `CF_API_TOKEN` and the Cloudflare account ID from CI secrets/environment. It never prints or commits the database URL/password. Hyperdrive caching is disabled so the gateway always reads the replicated Prisma standby state.
- Deployment still requires the Cloudflare API token to have Workers Scripts:Edit and Hyperdrive:Edit permissions. If those scopes are missing, the workflow fails without changing storefront routing.
- Expected public read endpoint after successful deployment: `https://stermont-prisma-gateway.stermontarcade.workers.dev`. Do not wire this URL into the storefront until the deployment health check and initial catalogue sync have both passed.

### Storefront read routing

- `mobile-shell/app.js` now attempts storefront reads in this order: Neon → Supabase → Prisma gateway. Both the one-request API and paginated full-catalogue path use the same order. The source marker is set to `prisma` only after a successful Prisma response.
- Prisma is read-only from the browser. There are no Prisma checkout, order, payment, inventory, admin or mutation endpoints. All write operations continue using the established Neon/Supabase flow.
- The Worker deployment script performs a live `/health` check after deploy. The catalogue sync workflow now also runs immediately on merge when the sync script/workflow changes, in addition to every 15 minutes, repository dispatch and manual execution.
- The endpoint URL is `https://stermont-prisma-gateway.stermontarcade.workers.dev/rest/v1/`; do not regard this as live until the deployment and first sync workflows pass.


## Tertiary operations being added

The gateway now has explicit, parameterized routes for:
- `GET /rest/v1/storefront_products` and `GET /rest/v1/categories` (active public catalogue only).
- `GET /rest/v1/delivery_fees` (active county fees only).
- `POST /rpc/create_guest_order` (calls the imported Neon checkout function with validated, bounded input).
- `POST /rpc/track_order` (calls the imported Neon tracking function with reference + phone).

The browser source is being extended to try Prisma only after the existing Neon and Supabase operations are unavailable. Checkout business-validation responses must stop the chain rather than retrying an invalid order on another provider. The same order reference is reused across providers.

## Still required before this is a complete three-provider failover

- Verify that the imported Prisma database actually contains the checkout/tracking functions and that their dependencies/triggers work under Prisma Postgres. A read-only Prisma schema query is pending owner approval.
- Replicate the operational dataset, not just products/categories: delivery fees, sellers, variants, vouchers, orders, order events, payment state, finance/inventory records, admin records and other mirrored tables.
- Add a durable Prisma failover outbox and a tested reconciliation path back to Neon, then Supabase. A scheduled Neon → Prisma copy alone is not safe once Prisma has accepted writes; it must preserve pending Prisma writes and resolve conflicts/idempotency.
- Extend the emergency orders admin to use Prisma when Supabase's database API is unavailable, while retaining Supabase Auth for administrator identity where that service remains reachable.
- Exercise quota-style HTTP 402/429 failures for Neon and Supabase, prove checkout/tracking/order edits are served by Prisma, and verify recovery/failback without duplicate orders, lost edits or inventory drift.
- The existing Supabase emergency orders page still does not record sales or deduct stock; this limit must not be described as full admin failover.
- Do not deploy or route production traffic until all above checks pass. The current PR remains draft and production remains Neon → Supabase.


## 2026-12-16 implementation correction — checkout/tracking third tier

This section supersedes earlier status paragraphs that said Prisma was catalogue-only or that no Prisma checkout route was being added.

- Browser fallback order is Neon → Supabase → Prisma for storefront reads, delivery-fee reads, guest checkout creation, and customer order tracking.
- Worker checkout calls the imported `public.create_guest_order(...)` function using validated parameters. The order insert and a row in `public.prisma_failover_outbox` are committed in one Prisma transaction; if the outbox insert fails, the order transaction rolls back.
- `sync-operational.mjs` mirrors sellers, product variants, delivery fees, vouchers, orders and order events from Neon. It locks those target tables and the Prisma outbox before reading pending writes. It does not overwrite pending Prisma orders or their voucher-use counts.
- `reconcile-orders-to-neon.mjs` claims pending outbox rows with `FOR UPDATE SKIP LOCKED`, copies orders/events to Neon idempotently by order reference, increments voucher use only when the order is newly inserted, then marks the outbox row reconciled. A crash after the Neon commit is safe to retry because existing matching orders are not reinserted or charged another voucher use.
- `.github/workflows/prisma-catalog-sync.yml` now runs both catalogue and operational sync every 15 minutes, on catalogue-change dispatch, and manually. The deploy workflow performs an initial sync before deploying the Worker. `.github/workflows/prisma-reconcile-to-neon.yml` retries pending order reconciliation every five minutes and manually.
- This is still not full admin failover. Sales, stock movements, expenses, payment administration, admin authentication/authorization, and all other admin mutation paths are not routed to Prisma. The M-Pesa Daraja callback was previously disabled and acknowledges without writing; do not infer payment automation from checkout order creation.
- The imported Prisma routines have been confirmed in Neon with matching signatures, but the Prisma target routine presence and live execution still require the first deployment/health and checkout integration verification. The Cloudflare account currently has no Hyperdrive configuration or deployed Worker.
- Do not mark Prisma active until the initial sync, Hyperdrive/Worker deployment, live product/category/fee reads, a real test order, outbox reconciliation, and Neon/Supabase/Prisma outage/recovery tests pass. Do not promise absolute 100% availability; this is a tested failover chain with bounded replication lag and provider/platform dependencies.
