# Emergency orders-only admin (Supabase failover)

Branch: `wip-emergency-orders-admin`. Not merged. Does not touch the live Neon admin.

## What exists
- Supabase project `stermont-fallback` (`wuuufrmsngawrmgxzlfm`). RLS is on for every table with no policies, so the browser can only reach orders through functions.
- Functions (recorded in `supabase/migrations/2026-12-15-emergency-orders-admin.sql`): `is_store_admin()` (checks `admin_profiles.user_id = auth.uid()`, role owner/admin), `admin_list_orders()`, `admin_set_order_state()`. Execute is granted to `authenticated` only.
- Trigger `link_admin_profile_on_auth_user`: when a confirmed Supabase auth user has the same email as an active `admin_profiles` row, it sets that row's `user_id`.
- Admin emails: the two active owner rows in `admin_profiles`.
- Page: `emergency-orders-admin.html` (noindex, not linked from anywhere, not in sitemap). Email + password sign-in with Supabase Auth. Approve, reject, stage, courier, tracking code, ETA, customer message. No customer emails, no sales/stock recording.
- Sync back to Neon already runs inside Supabase (pg_cron `failover-order-edits-push` and `failover-orders-push`, every 5 minutes). A Neon row is only overwritten if Neon's `updated_at` is not newer than the Supabase edit time; otherwise Neon's version is kept and `neon_sync_error` says so.
- Fixed: `scripts/sync-neon-to-supabase.mjs` (hourly mirror) now skips orders with `failover_edit_pending = true` and stops if it cannot read that list. Test: `sync-neon-to-supabase.pending-guard.test.mjs`.

## Owner steps still needed
1. Supabase dashboard > Authentication > Users > Add user, with a password you choose and "Auto confirm" on, for each admin email. Do not share the passwords.
2. Authentication > Sign In / Providers: turn off "Allow new users to sign up".
3. Test on the branch preview: sign in, approve a test order, press Refresh, wait 5 minutes with Neon reachable, confirm Neon shows the change.
4. Merge only after step 3 passes.

## Known limits
- Approving here does not record the sale or deduct stock. After Neon is back, use "Record sale & update stock" in `neon-admin-orders.html`.
- Not tested end to end with a real sign-in yet (no auth users exist).
