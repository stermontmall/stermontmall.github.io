-- Add read-only M-Pesa attempt and customer-notification context to the approved-admin orders RPC.
-- The RPC remains admin-gated and returns only the latest 500 orders plus related operational metadata.
create or replace function public.admin_list_orders(p_limit integer default 200)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'pg_catalog'
as $function$
declare
  lim integer := least(greatest(coalesce(p_limit,200),1),500);
  result jsonb;
begin
  if not public.is_store_admin() then
    raise exception 'Not an approved store administrator' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'orders', coalesce((
      select jsonb_agg(to_jsonb(o) order by o.created_at desc)
      from (select * from public.orders order by created_at desc limit lim) o
    ), '[]'::jsonb),
    'events', coalesce((
      select jsonb_agg(to_jsonb(e) order by e.created_at asc)
      from (
        select ev.order_id, ev.order_ref, ev.stage, ev.note, ev.actor_email, ev.created_at
        from public.order_events ev
        where ev.order_ref in (select ref from public.orders order by created_at desc limit lim)
        order by ev.created_at desc
        limit 3000
      ) e
    ), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(to_jsonb(p) order by p.created_at desc)
      from (
        select mp.order_ref, mp.status, mp.mpesa_receipt, mp.paid_amount, mp.paid_at,
               mp.result_code, mp.result_desc, mp.created_at
        from public.mpesa_payments mp
        where mp.order_ref in (select ref from public.orders order by created_at desc limit lim)
        order by mp.created_at desc
      ) p
    ), '[]'::jsonb),
    'notifications', coalesce((
      select jsonb_agg(to_jsonb(n) order by n.sent_at desc)
      from (
        select no.order_ref, no.status, no.recipient_type, no.recipient_email,
               no.success, no.error, no.sent_at
        from public.order_notifications no
        where no.order_ref in (select ref from public.orders order by created_at desc limit lim)
        order by no.sent_at desc
      ) n
    ), '[]'::jsonb)
  ) into result;

  return result;
end
$function$;

-- Keep this SECURITY DEFINER reporting RPC available only to signed-in sessions;
-- the function itself additionally checks public.is_store_admin().
revoke all on function public.admin_list_orders(integer) from public, anon;
grant execute on function public.admin_list_orders(integer) to authenticated;
