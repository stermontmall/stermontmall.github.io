create table if not exists public.mpesa_payments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  order_ref text not null check (char_length(order_ref) between 3 and 30),
  phone text not null,
  amount integer not null check (amount > 0),
  checkout_request_id text not null unique,
  merchant_request_id text,
  status text not null default 'pending',
  result_code integer,
  result_desc text,
  mpesa_receipt text unique,
  paid_amount numeric,
  paid_at timestamptz,
  raw jsonb
);

-- The old constraint rejected 'amount_mismatch', so the callback update failed.
alter table public.mpesa_payments drop constraint if exists mpesa_payments_status_check;
alter table public.mpesa_payments add constraint mpesa_payments_status_check
  check (status in ('pending','success','failed','cancelled','timeout','amount_mismatch'));

create index if not exists mpesa_payments_ref_idx on public.mpesa_payments (order_ref);
create index if not exists mpesa_payments_phone_created_idx on public.mpesa_payments (phone, created_at desc);

-- Service role only.
alter table public.mpesa_payments enable row level security;
revoke all on public.mpesa_payments from anon, authenticated;
