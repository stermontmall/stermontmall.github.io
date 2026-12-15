-- Emergency orders-only admin on the Supabase failover project (stermont-fallback).
-- These objects already exist in the live project; this file records them so the project can be rebuilt.
-- Tables have row-level security on with no policies, so the browser only reaches orders through these functions.

create or replace function public.is_store_admin()
returns boolean
language sql
stable security definer
set search_path to 'public', 'pg_catalog'
as $$
  select exists (
    select 1 from public.admin_profiles a
    where a.user_id is not null and a.user_id = auth.uid() and a.active and a.role in ('owner','admin')
  );
$$;

create or replace function public.admin_list_orders(p_limit integer default 200)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public', 'pg_catalog'
as $$
declare lim integer := least(greatest(coalesce(p_limit,200),1),500); result jsonb;
begin
  if not public.is_store_admin() then
    raise exception 'Not an approved store administrator' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'orders', coalesce((select jsonb_agg(to_jsonb(o) order by o.created_at desc) from (select * from public.orders order by created_at desc limit lim) o), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(to_jsonb(e) order by e.created_at asc) from (
        select ev.order_id, ev.order_ref, ev.stage, ev.note, ev.actor_email, ev.created_at
        from public.order_events ev
        where ev.order_ref in (select ref from public.orders order by created_at desc limit lim)
        order by ev.created_at desc limit 3000) e), '[]'::jsonb)
  ) into result;
  return result;
end $$;

create or replace function public.admin_set_order_state(p_order_id uuid, p_state text, p_courier text default null, p_tracking_code text default null, p_eta text default null, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $$
declare o public.orders%rowtype; actor text := coalesce(auth.jwt() ->> 'email', 'unknown'); nowts timestamptz := now();
begin
  if not public.is_store_admin() then
    raise exception 'Not an approved store administrator' using errcode = '42501';
  end if;
  if p_state is null or p_state not in ('confirmed','declined','packed','dispatched','delivered') then
    return jsonb_build_object('ok', false, 'reason', 'Unknown order state.');
  end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'Order not found.');
  end if;
  if p_state in ('packed','dispatched','delivered') and o.status <> 'paid' then
    return jsonb_build_object('ok', false, 'reason', 'Approve the order before updating its tracking.');
  end if;
  if p_state = 'dispatched' and o.method = 'pickup' then
    return jsonb_build_object('ok', false, 'reason', 'Pickup orders cannot be marked out for delivery.');
  end if;

  update public.orders set
    status = case p_state when 'confirmed' then 'paid' when 'declined' then 'declined' else status end,
    pay_verified = case p_state when 'confirmed' then true when 'declined' then false else pay_verified end,
    stage = case p_state when 'confirmed' then 'confirmed' when 'declined' then null else p_state end,
    decline_reason = case p_state when 'confirmed' then null when 'declined' then nullif(left(coalesce(p_note,''),300),'') else decline_reason end,
    courier = case when p_courier is null then courier else nullif(left(p_courier,80),'') end,
    tracking_code = case when p_tracking_code is null then tracking_code else nullif(left(p_tracking_code,80),'') end,
    eta = case when p_eta is null then eta else nullif(left(p_eta,80),'') end,
    tracking_note = case when p_note is null or p_state = 'declined' then tracking_note else nullif(left(p_note,300),'') end,
    handled_at = nowts, updated_at = nowts,
    failover_edit_pending = true, failover_edited_at = nowts
  where id = o.id
  returning * into o;

  insert into public.order_events (order_id, order_ref, stage, note, public_visible, actor_email, created_at, failover_pending)
  values (o.id, o.ref, p_state, nullif(left(coalesce(p_note,''),300),''), true, actor, nowts, true)
  on conflict do nothing;

  insert into public.admin_audit_log (actor_email, action, entity_type, entity_id, details)
  values (actor, 'order.' || p_state || '.failover', 'order', o.ref,
          jsonb_build_object('note', p_note, 'courier', p_courier, 'tracking_code', p_tracking_code, 'eta', p_eta, 'via', 'supabase-failover-admin'));

  return jsonb_build_object('ok', true, 'order', to_jsonb(o));
end $$;

revoke all on function public.is_store_admin() from public, anon;
revoke all on function public.admin_list_orders(integer) from public, anon;
revoke all on function public.admin_set_order_state(uuid, text, text, text, text, text) from public, anon;
grant execute on function public.is_store_admin() to authenticated;
grant execute on function public.admin_list_orders(integer) to authenticated;
grant execute on function public.admin_set_order_state(uuid, text, text, text, text, text) to authenticated;

-- Bind an admin_profiles row to its auth user when a CONFIRMED auth user with the same email appears
-- (created in the Supabase dashboard with a password). is_store_admin() then checks the user id.
create or replace function public.link_admin_profile_from_auth()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if new.email_confirmed_at is not null and new.email is not null then
    update public.admin_profiles
       set user_id = new.id
     where user_id is null and active
       and lower(email) = lower(new.email);
  end if;
  return new;
end
$$;
revoke all on function public.link_admin_profile_from_auth() from public, anon, authenticated;

drop trigger if exists link_admin_profile_on_auth_user on auth.users;
create trigger link_admin_profile_on_auth_user
after insert or update of email_confirmed_at on auth.users
for each row execute function public.link_admin_profile_from_auth();
