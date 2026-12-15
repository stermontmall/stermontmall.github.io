-- Applied to Supabase project wuuufrmsngawrmgxzlfm on 2026-12-15 (phase1_money_and_stock_tables).
-- Money & stock tables mirrored from Neon, plus an outbox that replays admin actions on Neon.

create table public.expenses (
  id bigint generated always as identity primary key,
  spent_on date not null default current_date,
  category text not null check (char_length(category) between 2 and 40),
  amount numeric not null check (amount > 0),
  note text check (note is null or char_length(note) <= 200),
  created_by text,
  created_at timestamptz not null default now()
);
create table public.sales (
  id bigint generated always as identity primary key,
  order_ref text not null,
  product_id text not null references public.products(id) on delete restrict,
  product_code text,
  product_name text not null,
  qty integer not null check (qty > 0),
  unit_price numeric not null check (unit_price >= 0),
  line_total numeric not null check (line_total >= 0),
  sold_at timestamptz not null default now(),
  unique (order_ref, product_id)
);
create index sales_sold_at_idx on public.sales (sold_at desc);
create index sales_product_idx on public.sales (product_id, sold_at desc);
create table public.stock_restocks (
  id bigint generated always as identity primary key,
  product_id text not null references public.products(id) on delete restrict,
  qty integer not null check (qty > 0),
  supplier text check (supplier is null or char_length(supplier) <= 160),
  created_at timestamptz not null default now(),
  created_by text,
  restocked_on date not null default current_date,
  unit_cost numeric check (unit_cost is null or unit_cost >= 0)
);
create table public.loss_logs (
  id bigint generated always as identity primary key,
  product_id text not null references public.products(id) on delete restrict,
  reason text not null check (char_length(reason) between 2 and 60),
  qty integer not null check (qty > 0),
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now(),
  created_by text
);
create table public.vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code) and char_length(code) between 3 and 24),
  discount_type text not null default 'fixed' check (discount_type in ('fixed','percent')),
  discount_value integer not null default 1 check (discount_value > 0),
  min_subtotal integer not null default 0 check (min_subtotal >= 0),
  max_discount integer check (max_discount is null or max_discount > 0),
  phone_suffix text check (phone_suffix is null or char_length(phone_suffix) = 9),
  starts_at timestamptz,
  expires_at timestamptz,
  max_uses integer check (max_uses is null or max_uses > 0),
  uses integer not null default 0 check (uses >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  kind text,
  value numeric,
  min_order numeric,
  used_count integer,
  public_offer boolean not null default false,
  note text,
  created_by text,
  first_order_only boolean not null default false
);
create table public.sellers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (char_length(email) <= 200 and email like '%_@_%._%'),
  phone text check (phone is null or char_length(phone) <= 20),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index sellers_email_lower_key on public.sellers (lower(email));
create table public.payment_settings (key text primary key, value text not null);
create table public.failover_outbox (
  id bigint generated always as identity primary key,
  kind text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  pushed_at timestamptz,
  error text
);
create index failover_outbox_pending_idx on public.failover_outbox (id) where pushed_at is null;

alter table public.expenses enable row level security;
alter table public.sales enable row level security;
alter table public.stock_restocks enable row level security;
alter table public.loss_logs enable row level security;
alter table public.vouchers enable row level security;
alter table public.sellers enable row level security;
alter table public.payment_settings enable row level security;
alter table public.failover_outbox enable row level security;

create policy expenses_admin_all on public.expenses for all using (public.is_store_admin()) with check (public.is_store_admin());
create policy loss_logs_admin_all on public.loss_logs for all using (public.is_store_admin()) with check (public.is_store_admin());
create policy sales_admin_read on public.sales for select using (public.is_store_admin());
create policy sellers_admin_all on public.sellers for all using (public.is_store_admin()) with check (public.is_store_admin());
create policy stock_restocks_admin_all on public.stock_restocks for all using (public.is_store_admin()) with check (public.is_store_admin());
create policy vouchers_admin_all on public.vouchers for all using (public.is_store_admin()) with check (public.is_store_admin());
create policy payment_settings_admin_all on public.payment_settings for all using (public.is_store_admin()) with check (public.is_store_admin());

revoke all on public.expenses, public.sales, public.stock_restocks, public.loss_logs, public.vouchers, public.sellers, public.payment_settings, public.failover_outbox from anon;
revoke all on public.failover_outbox from authenticated;

create or replace function public.outbox_capture() returns trigger
language plpgsql security definer set search_path to 'pg_catalog','public' as $fn$
begin
  if coalesce(current_setting('app.skip_outbox', true),'') = '1' then return null; end if;
  insert into public.failover_outbox(kind, payload) values (
    tg_table_name,
    jsonb_build_object('op', tg_op,
      'row', case when tg_op = 'DELETE' then null else to_jsonb(new) end,
      'old', case when tg_op = 'INSERT' then null else to_jsonb(old) end));
  return null;
end $fn$;

create trigger expenses_outbox after insert or update or delete on public.expenses for each row execute function public.outbox_capture();
create trigger vouchers_outbox after insert or update or delete on public.vouchers for each row execute function public.outbox_capture();
create trigger sellers_outbox after insert or update or delete on public.sellers for each row execute function public.outbox_capture();
create trigger payment_settings_outbox after insert or update or delete on public.payment_settings for each row execute function public.outbox_capture();

-- record_sale, reverse_sale, restock_product, record_loss: same behaviour as Neon, plus an outbox row.
-- Full function bodies are in the live database (pg_get_functiondef) and match Neon's versions;
-- see also supabase/migrations/2026-12-15-failover-push-to-neon.sql for the replay side.
