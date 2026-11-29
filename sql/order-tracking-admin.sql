-- Order tracking + admin approve/reject (applied to Neon project stermont-arcade-temporary, database stermont, on 2026-11-29)
-- Additive and safe to re-run.

alter table public.orders
  add column if not exists decline_reason text,
  add column if not exists courier text,
  add column if not exists tracking_code text,
  add column if not exists eta text,
  add column if not exists tracking_note text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'orders_tracking_lengths_check') then
    alter table public.orders add constraint orders_tracking_lengths_check check (
      (decline_reason is null or char_length(decline_reason) <= 300) and
      (courier is null or char_length(courier) <= 80) and
      (tracking_code is null or char_length(tracking_code) <= 80) and
      (eta is null or char_length(eta) <= 80) and
      (tracking_note is null or char_length(tracking_note) <= 300));
  end if;
end $$;

-- One row per status/tracking change. Admins read and insert; nobody updates or deletes. Customers see rows only through track_order().
create table if not exists public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  order_ref text not null,
  stage text not null,            -- pending | confirmed | packed | dispatched | delivered | declined
  note text,
  public_visible boolean not null default true,
  actor_email text,
  created_at timestamptz not null default now(),
  constraint order_events_note_check check (note is null or char_length(note) <= 300)
);
create index if not exists order_events_order_idx on public.order_events (order_id, created_at);
alter table public.order_events enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'order_events' and policyname = 'order_events_admin_read') then
    create policy order_events_admin_read on public.order_events for select to authenticated using (is_store_admin());
  end if;
  if not exists (select 1 from pg_policies where tablename = 'order_events' and policyname = 'order_events_admin_insert') then
    create policy order_events_admin_insert on public.order_events for insert to authenticated with check (is_store_admin());
  end if;
end $$;

grant select, insert on public.order_events to authenticated;
grant usage, select on sequence public.order_events_id_seq to authenticated;

-- Backfill: every existing order gets an "Order placed" event, plus one for its current handled state.
insert into public.order_events (order_id, order_ref, stage, note, created_at)
select o.id, o.ref, 'pending', 'Order placed', o.created_at from public.orders o
where not exists (select 1 from public.order_events e where e.order_id = o.id);

insert into public.order_events (order_id, order_ref, stage, note, created_at)
select o.id, o.ref, case when o.status = 'declined' then 'declined' else coalesce(o.stage, 'confirmed') end, null, o.handled_at
from public.orders o
where o.handled_at is not null and (o.status = 'declined' or o.stage in ('confirmed','packed','dispatched','delivered'))
  and (select count(*) from public.order_events e where e.order_id = o.id) = 1;

-- Public tracking lookup (order ref + phone). Now also returns courier/tracking/ETA/message, the progress events and the rejection reason.
create or replace function public.track_order(p_ref text, p_phone text)
returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select coalesce(
    (select jsonb_build_object(
        'ok', true, 'found', true, 'ref', o.ref, 'status', o.status, 'stage', o.stage,
        'method', o.method, 'county', o.county, 'subtotal', o.subtotal, 'created_at', o.created_at,
        'items', (select coalesce(jsonb_agg(jsonb_build_object('name', x->>'name', 'qty', x->'qty')), '[]'::jsonb) from jsonb_array_elements(o.items) x),
        'tracking', jsonb_build_object('courier', o.courier, 'tracking_code', o.tracking_code, 'eta', o.eta, 'note', o.tracking_note),
        'reason', case when o.status = 'declined' then o.decline_reason end,
        'events', (select coalesce(jsonb_agg(jsonb_build_object('stage', e.stage, 'note', e.note, 'at', e.created_at) order by e.created_at), '[]'::jsonb)
                   from public.order_events e where e.order_id = o.id and e.public_visible))
     from public.orders o
     where upper(o.ref) = upper(trim(p_ref))
       and length(regexp_replace(coalesce(p_phone,''), '\D', '', 'g')) >= 9
       and right(regexp_replace(o.phone, '\D', '', 'g'), 9) = right(regexp_replace(p_phone, '\D', '', 'g'), 9)
     limit 1),
    jsonb_build_object('ok', false, 'found', false, 'reason', 'We could not find an order with those details.'));
$function$;
