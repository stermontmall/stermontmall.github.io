-- Run on NEON (project restless-shape-79120240) on 2026-12-15 so the Supabase failover can replay actions.
-- Limited to what push_failover_actions_to_neon() and push_order_edits_to_neon() need.
grant select, insert, delete on public.sales to supabase_sync;
grant select, insert on public.stock_restocks to supabase_sync;
grant select, insert on public.loss_logs to supabase_sync;
grant select, insert, update, delete on public.expenses to supabase_sync;
grant select, insert, delete on public.vouchers to supabase_sync;
grant update (code,discount_type,discount_value,min_subtotal,max_discount,phone_suffix,starts_at,expires_at,max_uses,active,created_at,kind,value,min_order,public_offer,note,created_by,first_order_only) on public.vouchers to supabase_sync;
grant select, insert, update, delete on public.sellers to supabase_sync;
grant select, insert, update, delete on public.payment_settings to supabase_sync;
grant update (stock) on public.products to supabase_sync;
grant update (sales_recorded,status,stage,pay_verified,handled_at,decline_reason,courier,tracking_code,eta,tracking_note,updated_at) on public.orders to supabase_sync;
grant insert on public.order_events to supabase_sync;
grant insert on public.admin_audit_log to supabase_sync;
create policy supabase_sync_all_sales on public.sales for all to supabase_sync using (true) with check (true);
create policy supabase_sync_all_stock_restocks on public.stock_restocks for all to supabase_sync using (true) with check (true);
create policy supabase_sync_all_loss_logs on public.loss_logs for all to supabase_sync using (true) with check (true);
create policy supabase_sync_all_expenses on public.expenses for all to supabase_sync using (true) with check (true);
create policy supabase_sync_all_vouchers on public.vouchers for all to supabase_sync using (true) with check (true);
create policy supabase_sync_all_sellers on public.sellers for all to supabase_sync using (true) with check (true);
create policy supabase_sync_update_products on public.products for update to supabase_sync using (true) with check (true);
create policy supabase_sync_update_orders on public.orders for update to supabase_sync using (true) with check (true);
create policy supabase_sync_insert_order_events on public.order_events for insert to supabase_sync with check (true);
create policy supabase_sync_insert_admin_audit_log on public.admin_audit_log for insert to supabase_sync with check (true);
