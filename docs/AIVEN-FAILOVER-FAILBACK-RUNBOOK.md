# Stermont Arcade — Neon / Supabase / Aiven Failover and Failback Runbook

Status: Operational runbook draft. Aiven sections updated 2026-12-17 from the repository code. It is not proof of a completed outage simulation.

## Architecture boundaries

- Supabase: current application primary for the payment Worker RPC path and the source database for the Aiven sync workflow. Supabase also provides the configured Auth, REST, Storage and Edge Functions used by the application.
- Aiven `stermont_replica`: secondary standby populated from Supabase. The current Worker tries Supabase first and falls back to Aiven only for classified provider-unavailable responses. Aiven is not a full Supabase replacement (no Auth or Storage route is implemented here).
- Neon: a previous database in this architecture. Do not assume it is currently authoritative, reachable, or part of the active Aiven sync path. The current Aiven workflow does not copy Neon into Aiven.
  - `stermont-aiven-read-gateway`: read-only storefront and delivery-fee fallback.
  - `stermont-aiven-payment-gateway`: private service bound to `mpesa-till`. It CAN write guest orders and M-Pesa STK/callback records, and logs them in `public.aiven_failover_outbox`.
- M-Pesa Paybill/till reference remains 0748888230. Never initiate a second payment or generate a new order reference just because a request timed out.

## Before relying on Aiven

- `.github/workflows/aiven-failover.yml` schedules Supabase-to-Aiven synchronization every 30 minutes and reconciles supported Aiven outbox writes back to Supabase.
- Before syncing, the workflow checks `pg_subscription` on the Aiven target database and stops if any subscription there is enabled. This check does not inspect Neon source-side replication slots or prove that Neon replication is healthy. Do not enable or disable replication as an improvised recovery step. Check the exact latest workflow run and its sync result before relying on Aiven.
- Data written after the last successful sync may be missing on Aiven.

## Ten-step failover and failback procedure

### 1. Detect and classify the primary failure

Treat HTTP 402 quota exhaustion, HTTP 429 throttling, connection refusal and bounded connection/query timeouts as primary-unavailable signals only after the configured retry budget is exhausted. Distinguish them from validation errors, permission errors and application bugs; those must not silently switch providers.

Record the UTC incident start, provider response class and last confirmed successful Neon write. Do not log connection strings, customer data, payment credentials or service-role keys.

### 2. Fence Neon writes and prevent split brain

Open the incident circuit breaker for Neon writes at the trusted server-side gateway. Keep one authoritative write path at a time. Aiven may be written only through the private payment gateway, and only while Supabase is unavailable. Never let clients write directly to any database.

Use the same existing order reference for retries. Do not create a second order or repeat an M-Pesa charge on an ambiguous timeout. Payment callbacks must be deduplicated by their provider transaction identifiers and associated order reference.

### 3. Continue through the Supabase application fallback

Keep Supabase Auth, REST, Storage and Edge Functions operating as configured. Guest checkout writes use the existing Supabase path and preserve the original order reference and idempotency data.

The connected Supabase database has these reconciliation markers:
- orders.synced_to_neon_at, orders.failover_edit_pending, orders.failover_edited_at
- order_events.failover_pending
- admin_audit_log.failover_pending
- failover_outbox.pushed_at and failover_outbox.error

Do not alter those flags manually during an incident. The scheduled jobs own their state transitions.

### 4. If Supabase is also unavailable, use Aiven within its limits

Catalogue and delivery-fee reads go through the read gateway. Guest orders and M-Pesa records go through the payment gateway. Admin, stock and finance writes are not in the payment gateway's allowlist. Never expose the Aiven URI to browser JavaScript.

After Supabase recovers, run the sync workflow and confirm `aiven_failover_outbox` has no unreconciled rows before reconciling to Neon.

### 5. Confirm the intended primary is healthy before reconciliation

The current Worker and sync code use Supabase as the primary application database and Aiven as the secondary. Verify Supabase is reachable and healthy before reconciling Aiven outbox writes back to it. Do not switch the reconciliation target to Neon unless a separately reviewed migration/failback plan explicitly changes the active architecture.

Check order references and payment transaction identifiers for conflicts before replaying any pending fallback records. An existing order with the same reference is not automatically equivalent to the fallback copy.

### 6. Dry-run order edits and failover outbox actions

On the Supabase project, inspect the generated SQL without executing it:

    SELECT public.push_order_edits_to_neon(true);
    SELECT public.push_failover_actions_to_neon(true);

These functions have explicit dry-run modes. Review the generated statements and ensure they target only intended rows. The order-insert function push_orders_to_neon() has no dry-run argument; do not pretend it does. Before invoking it, compare every pending order reference and payment code with Neon and stop on mismatched duplicates.

Read-only queue summary:

    SELECT
      (SELECT count(*) FROM public.orders WHERE synced_to_neon_at IS NULL) AS pending_orders,
      (SELECT count(*) FROM public.orders WHERE failover_edit_pending) AS pending_order_edits,
      (SELECT count(*) FROM public.order_events WHERE failover_pending) AS pending_order_events,
      (SELECT count(*) FROM public.failover_outbox WHERE pushed_at IS NULL) AS pending_outbox,
      (SELECT count(*) FROM public.failover_outbox WHERE error IS NOT NULL) AS outbox_errors,
      (SELECT count(*) FROM public.admin_audit_log WHERE failover_pending) AS pending_audit;

### 7. Reconcile outage-period orders first, idempotently

After resolving duplicate/conflicting references, invoke the existing Supabase reconciliation function:

    SELECT public.push_orders_to_neon();

The current function inserts using ON CONFLICT DO NOTHING. It marks an order as synchronized even when Neon already has a conflicting order reference or payment code, recording a neon_sync_error. Therefore, inspect every non-null neon_sync_error and reconcile those conflicts manually; do not clear the error or pending state simply to make the counters zero.

Verify that the Neon order's customer, cart, amount, payment state, voucher and delivery fields match before considering a duplicate resolved. Never replay M-Pesa charges.

### 8. Replay order edits, events, audit history and outbox actions

After orders exist on Neon, replay the remaining Supabase writes:

    SELECT public.push_order_edits_to_neon();
    SELECT public.push_failover_actions_to_neon();

The edit function uses a timestamp conflict guard and reports when the Neon copy changed after the fallback edit. The outbox function generates idempotent inserts/updates for supported action types, including sales, restocks, losses, expenses, vouchers and payment settings. Review any error count and any Neon-version conflict instead of overwriting newer primary data.

Re-run the read-only queue summary from step 6. Require zero pending orders, edits, events, outbox actions and audit rows, and inspect all non-null neon_sync_error values.

### 9. Reconcile Neon sequences before reopening writes

After all data replay is complete, generate a sequence-advance plan only for the explicitly approved reconciliation target. In the current Supabase-primary design, this sequence-repair step is not an automatic Neon operation. Do not run the following Neon-specific generator unless a separately approved Neon failback plan makes Neon the target.

    SELECT format(
      'SELECT setval(%L, GREATEST(COALESCE((SELECT max(%I) FROM %I.%I), 1), COALESCE((SELECT last_value FROM pg_sequences WHERE schemaname=%L AND sequencename=%L), 1)), (SELECT max(%I) FROM %I.%I) IS NOT NULL OR (SELECT last_value FROM pg_sequences WHERE schemaname=%L AND sequencename=%L) IS NOT NULL);',
      pg_get_serial_sequence(format('%I.%I', n.nspname, t.relname), a.attname),
      a.attname, n.nspname, t.relname,
      n.nspname, s.relname,
      a.attname, n.nspname, t.relname,
      n.nspname, s.relname
    ) AS dry_run_setval_sql
    FROM pg_class s
    JOIN pg_depend d ON d.objid=s.oid AND d.deptype IN ('a','i')
    JOIN pg_class t ON t.oid=d.refobjid
    JOIN pg_namespace n ON n.oid=t.relnamespace
    JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum=d.refobjsubid
    WHERE s.relkind='S' AND n.nspname='public'
    ORDER BY t.relname, a.attname;

Review the generated statements and their table/column targets. Only then execute the reviewed statements on Neon. setval is not transactional and cannot be rolled back by a SQL transaction; never run the generated statements as part of a speculative transaction. The expression preserves the greater of the existing sequence value and the table's maximum key, preventing sequence reuse after replay.

### 10. Verify, then return traffic to the intended primary

Verify order/payment uniqueness, zero unreconciled Aiven outbox rows, and that the Supabase copies match the Aiven fallback writes. The current implementation does not establish or manage a Neon-to-Aiven logical subscription. Do not run `ALTER SUBSCRIPTION`, enable/disable a subscription, drop a replication slot, or rebuild a publication based on this runbook. If a separate Neon logical replication configuration is later introduced, inspect its source slot/publication and target subscription with a dedicated reviewed procedure first.

After every check passes, route traffic back to Supabase through the existing Worker path and continue monitoring. A future Neon restoration is a separate change requiring its own verified data-parity and rollback plan.

## Rollback and safety validation

- Before any replay: keep the Neon write fence active and preserve Supabase pending markers/outbox rows.
- Dry-run: use push_order_edits_to_neon(true) and push_failover_actions_to_neon(true); inspect SQL before live replay.
- Order insert caveat: push_orders_to_neon() has no dry-run mode. Its current ON CONFLICT DO NOTHING behavior must be paired with explicit duplicate-reference/payment-code reconciliation.
- Partial replay: do not clear pending flags manually. The functions clear markers only after their own successful remote operations, or record an error/conflict for review.
- Sequence rollback: setval cannot be rolled back transactionally. The dry-run output must be reviewed before execution; values are only advanced, never deliberately lowered.
- Aiven: writes there do not flow back through logical replication. They return only through the sync workflow (to Supabase), then the Neon reconciliation above.

## Baseline at runbook creation (2026-12-16, not rechecked)

Supabase cron inspection found active jobs:
- failover-orders-push — every 5 minutes
- failover-order-edits-push — every 5 minutes
- failover-actions-push — every 5 minutes
- failover-catalog-pull — daily

Latest recorded run for each was succeeded; zero failures were reported over the previous 24 hours. The live queue summary returned zero pending orders, order edits, order events, outbox actions, outbox errors and pending audit rows. This is baseline evidence, not an outage/failback test.
