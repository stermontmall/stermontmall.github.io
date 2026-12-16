# HANDOFF: Daraja STK Push (branch wip-daraja-stk)

## Done
- Branch created from main (2dd872d).
- Found the Supabase project `stermont-fallback` already has the full server side: `mpesa_worker_authorize`, `mpesa_stk_record_start`, `mpesa_stk_callback_worker`, `mpesa_stk_status_worker` (token protected, SECURITY DEFINER), marking `orders.pay_verified` on success.
- `mpesa_payments_status_check` already allows `amount_mismatch`, so the old v21 callback bug is gone with the DB.
- Added `workers/mpesa-till/worker.js`: Cloudflare Worker that validates the order via Supabase, sends the Buy Goods STK Push, records it, handles the Safaricom callback, and serves status polling. Replaces the D1 version that was deployed to the `mpesa-till` Worker on 2026-12-16.
- Enabled RLS on `public.mpesa_stk_requests` (migration enable_rls_mpesa_stk_requests, SQL in supabase/sql/). Verified: RLS on, functions owned by postgres which bypasses RLS.

## Left
1. Set Worker secrets (owner does this): CONSUMER_KEY, CONSUMER_SECRET, PASSKEY, CALLBACK_SECRET, WORKER_TOKEN (the token whose sha256 is in private.mpesa_worker_auth), SUPABASE_KEY. Set vars: MPESA_ENV=sandbox first, SHORTCODE, TILL_NUMBER, SUPABASE_URL, ALLOWED_ORIGIN.
2. Confirm the RPCs are executable with the key used as SUPABASE_KEY (grants were not visible from information_schema).
3. Deploy the Worker, then test end to end in sandbox.
4. Checkout page: add a Pay with M-Pesa button that calls POST /mpesa/pay, polls GET /mpesa/status/<id>?orderId=<ref>, and keeps the manual Paybill code as fallback. Needs a timeout and ambiguous-response message, never auto-retry the pay POST.
5. Register the callback URL with Safaricom (production) and switch MPESA_ENV=production only after sandbox passes.
6. Remove the unused `mpesa_payments`/`mpesa_worker_*` duplicate flow or document which is canonical.

## Decisions
- Supabase is the database for orders and payments (chosen by owner 2026-12-16).
- Till (Buy Goods) payments, `CustomerBuyGoodsOnline`.
- Worker uses `mpesa_stk_requests` + `mpesa_stk_*` RPCs because they are the only complete start/callback/status set.
- No credentials are stored in the repo.
- Merge to main only when finished and tested.
