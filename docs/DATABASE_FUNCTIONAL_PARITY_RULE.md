# Stermont Database Functional Parity Rule

## Objective

Neon, Supabase, and Aiven must preserve the same customer-visible and administrator-visible Stermont website functionality. A replica is not promotion-ready merely because its tables or row counts match. It must provide the same required data, schema behaviour, access rules, API contracts, database functions, triggers, constraints, and payment workflows.

## Authority and failover order

- Normal operation: Neon is primary; Supabase is the first fallback; Aiven is the next fallback.
- When Neon is unavailable, Supabase remains active and accepts production changes.
- When Supabase is unavailable, Aiven may be promoted only after the Aiven promotion gates pass.
- When a failed database returns, it remains in standby until it has caught up from the currently authoritative database and passes data and functional verification.
- Never allow uncontrolled simultaneous writes or let a stale returning database overwrite newer data.
- Do not change or weaken the existing Neon-to-Supabase failover while implementing Supabase-to-Aiven reliability.

## Required functional parity

Every eligible database must support the same required capabilities, including:

1. Storefront product and category reads, search, product details, slug redirects, pack/variant selection, pricing, stock display, and publishing visibility.
2. Admin authentication/authorization and all required admin reads and writes: product edits, categories, variants, pricing, stock, publishing rules, delivery fees, sellers, vouchers, expenses, sales, restocks, loss logs, adverts, quotations, messages, reviews, and audit history.
3. Customer accounts and customer-facing workflows used by the live site.
4. Checkout, order creation, order updates, order notifications, order events, delivery information, and order history.
5. M-Pesa Daraja STK push initiation, C2B/payment records, callback receipt, callback journaling, payment status transitions, reconciliation, and idempotent replay protection.
6. Required database views (including storefront-facing views), functions/RPCs, triggers, constraints, indexes, sequences, extensions, policies, grants, and row-level security behaviour.
7. Existing Cloudflare Worker routes, service bindings, D1 callback journal, secrets, and environment configuration required by the application.

The exact inventory must be derived from the live application code and the active Supabase schema; do not assume this illustrative list is complete.

## Promotion gates

Before Neon or Aiven can become active, automated checks must verify:

- Required tables, views, materialized views, columns, types, defaults, indexes, constraints, foreign keys, functions, triggers, extensions, grants, RLS policies, and roles are present and compatible.
- Required data has been replicated, including inserts, updates, deletes, and append-only event history.
- Record-level comparisons and critical business invariants pass; row counts alone are insufficient.
- Identity/serial sequences are advanced beyond existing identifiers.
- Storefront API responses and admin operations behave equivalently.
- Checkout/order lifecycle tests pass without charging real customers.
- Daraja callback handling, journal persistence, idempotency, and payment-state reconciliation pass using synthetic fixtures only.
- Replication freshness is within the configured threshold and all failover outbox records are reconciled.
- The live routing configuration points to exactly one writable authority.
- A failed gate blocks promotion, preserves the currently active database, and raises an actionable alert.

## Test strategy

Maintain a shared, non-destructive functional parity suite and run it against Supabase, Neon, and Aiven. Use synthetic fixtures and rollback/isolated test data. Include read tests and controlled write/read-back tests for each supported operation. Never initiate a real Daraja charge as part of a health check.

Test the actual application-facing endpoints and Worker routes, not only direct SQL connectivity. Verify storefront, admin, checkout, order, and payment paths independently.

## Recovery and failback

- Supabase remains fully operational while Neon recovers.
- Neon must catch up from Supabase before failback; Aiven must catch up from the current authority before promotion.
- Reconcile payment callbacks and durable write journals without duplicating completed transactions.
- Verify data parity and functional parity before switching traffic.
- After a successful switch, retain the previous database as a synchronized fallback and resume replication in the correct direction.
- If any verification fails, keep the current authority active and retry safely.

## Non-negotiable project constraints

- Preserve the existing Neon → Supabase → Aiven architecture and current live website data/updates.
- Do not introduce Prisma.
- Do not change Version 8 product-publishing rules.
- Do not edit protected generated files or `.github/workflows/product-pages.yml`.
- Preserve the ImageKit CDN host and M-Pesa Till configuration.
- Use existing free-tier resources only; additional spend must remain KSh 0.
- Never claim functional parity or automatic failover is complete until the live application paths have been tested and the evidence is recorded.

## Definition of done

Neon and Aiven are functionally equivalent to Supabase for the required live shop workflows; each can be promoted without removing customer or administrator capabilities, losing accepted writes, duplicating payments, or requiring manual code/configuration changes. A passing replication job or matching row counts alone does not satisfy this definition.
