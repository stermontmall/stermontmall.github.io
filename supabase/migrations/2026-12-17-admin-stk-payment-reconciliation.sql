-- Restrict M-Pesa transaction visibility to signed-in store admins.
-- Include Daraja STK receipts in the admin reconciliation screen without misclassifying them as C2B Till callbacks.
begin;
drop policy if exists "Store admins can read M-Pesa STK requests" on public.mpesa_stk_requests;
create policy "Store admins can read M-Pesa STK requests"
on public.mpesa_stk_requests for select to authenticated
using (public.is_store_admin());
drop policy if exists "Store admins can read M-Pesa C2B payments" on public.mpesa_c2b_payments;
create policy "Store admins can read M-Pesa C2B payments"
on public.mpesa_c2b_payments for select to authenticated
using (public.is_store_admin());
grant select on public.mpesa_stk_requests, public.mpesa_c2b_payments to authenticated;
revoke all on public.mpesa_stk_requests, public.mpesa_c2b_payments from anon;
commit;
