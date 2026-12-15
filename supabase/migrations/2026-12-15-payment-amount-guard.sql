-- Match Neon orders_guest_payment_amount_guard on the Supabase failover database.
-- Guest orders with an M-Pesa reference must not be accepted when the submitted
-- amount is below the server-calculated order total.
create or replace function public.enforce_guest_order_payment_amount()
returns trigger
language plpgsql
set search_path to 'pg_catalog', 'public'
as $$
begin
  if new.user_id is null
     and new.pay_code is not null
     and coalesce(new.pay_amount, 0) < new.subtotal then
    raise exception 'Payment amount is below the order total';
  end if;
  return new;
end;
$$;

drop trigger if exists orders_guest_payment_amount_guard on public.orders;
create trigger orders_guest_payment_amount_guard
before insert or update of subtotal, pay_amount, pay_code, user_id
on public.orders
for each row
execute function public.enforce_guest_order_payment_amount();

revoke all on function public.enforce_guest_order_payment_amount() from public, anon, authenticated;
