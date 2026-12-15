-- Mirror the remaining live Neon public admin/reporting tables into Supabase.
-- All writes are server-side through the GitHub Actions service-role secret.
-- RLS is enabled with no client policies: no anonymous or authenticated direct access.

create sequence if not exists public.advert_publish_audit_id_seq;
create sequence if not exists public.google_sitemap_submissions_id_seq;
create sequence if not exists public.seo_audits_id_seq;
create sequence if not exists public.client_quotation_seq;

create table if not exists public.advert_drafts (
  id uuid primary key default gen_random_uuid(),
  advert_type text not null check (advert_type in ('product','service')),
  status text not null default 'draft' check (status in ('draft','pending_review','approved','published','rejected')),
  title text not null check (char_length(title) between 1 and 180),
  slug text,
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload)='object'),
  proposed_price numeric check (proposed_price is null or proposed_price>=0),
  source text not null default 'chatgpt',
  created_by text,
  reviewed_by text,
  reviewed_at timestamptz,
  published_at timestamptz,
  published_record_id text,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists advert_drafts_status_created_idx on public.advert_drafts(status,created_at desc);
create index if not exists advert_drafts_type_created_idx on public.advert_drafts(advert_type,created_at desc);

create table if not exists public.advert_publish_audit (
  id bigint primary key default nextval('public.advert_publish_audit_id_seq'),
  draft_id uuid references public.advert_drafts(id) on delete set null,
  advert_type text not null check (advert_type in ('product','service')),
  action text not null check (action in ('created','submitted','approved','rejected','published','publish_failed')),
  actor text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists advert_publish_audit_draft_idx on public.advert_publish_audit(draft_id,created_at desc);
alter sequence public.advert_publish_audit_id_seq owned by public.advert_publish_audit.id;

create table if not exists public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  token_hash bytea not null unique,
  customer_name text not null check (char_length(customer_name) between 2 and 100),
  phone text not null check (char_length(phone) between 7 and 20),
  email text,
  status text not null default 'open' check (status in ('open','waiting','closed')),
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists chat_conversations_status_last_message_idx on public.chat_conversations(status,last_message_at desc);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
  sender text not null check (sender in ('customer','staff')),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_conversation_created_idx on public.chat_messages(conversation_id,created_at);

create sequence if not exists public.client_quotation_seq;
create table if not exists public.client_quotations (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default ('QT-' || to_char((now() at time zone 'Africa/Nairobi'),'YYMM') || '-' || lpad(nextval('public.client_quotation_seq')::text,4,'0')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by text,
  status text not null default 'draft' check (status in ('draft','sent','accepted','declined','expired')),
  client_name text not null check (char_length(client_name) between 2 and 120),
  client_company text check (client_company is null or char_length(client_company)<=160),
  client_phone text check (client_phone is null or char_length(client_phone)<=30),
  client_email text check (client_email is null or char_length(client_email)<=150),
  client_pin text check (client_pin is null or char_length(client_pin)<=30),
  client_address text check (client_address is null or char_length(client_address)<=300),
  items jsonb not null check (jsonb_typeof(items)='array' and jsonb_array_length(items) between 1 and 100),
  discount_type text not null default 'none' check (discount_type in ('none','percent','fixed')),
  discount_value numeric not null default 0 check (discount_value>=0),
  vat_rate numeric not null default 16 check (vat_rate between 0 and 100),
  vat_inclusive boolean not null default false,
  delivery_fee numeric not null default 0 check (delivery_fee>=0),
  deposit_percent numeric not null default 0 check (deposit_percent between 0 and 100),
  valid_days integer not null default 14 check (valid_days between 1 and 365),
  valid_until date,
  payment_terms text check (payment_terms is null or char_length(payment_terms)<=300),
  delivery_terms text check (delivery_terms is null or char_length(delivery_terms)<=300),
  notes text check (notes is null or char_length(notes)<=1000),
  terms text check (terms is null or char_length(terms)<=2000),
  subtotal numeric not null default 0 check (subtotal>=0),
  discount_amount numeric not null default 0 check (discount_amount>=0),
  vat_amount numeric not null default 0 check (vat_amount>=0),
  total numeric not null default 0 check (total>=0),
  sent_at timestamptz,
  accepted_at timestamptz,
  anonymous boolean not null default false
);
create index if not exists client_quotations_created_idx on public.client_quotations(created_at desc);
create index if not exists client_quotations_status_idx on public.client_quotations(status);

create table if not exists public.content_topics (
  slug text primary key,
  title text not null,
  angle text not null default '',
  keywords text[] not null default '{}'::text[],
  facts text[] not null default '{}'::text[],
  links text[] not null default '{}'::text[],
  status text not null default 'pending',
  note text,
  drafted_on date,
  source_updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);
create index if not exists content_topics_status_idx on public.content_topics(status,slug);

create table if not exists public.google_index_inspections (
  url text primary key,
  verdict text not null default 'UNKNOWN',
  coverage_state text not null default 'Unknown',
  last_crawl timestamptz,
  google_canonical text,
  inspected_at timestamptz not null default now(),
  raw jsonb not null default '{}'::jsonb
);
create index if not exists google_index_inspections_state_idx on public.google_index_inspections(verdict,inspected_at desc);

create table if not exists public.google_product_sitemap_urls (
  url text primary key,
  slug text not null,
  lastmod timestamptz,
  synced_at timestamptz not null default now()
);

create table if not exists public.google_sitemap_submissions (
  id bigint primary key default nextval('public.google_sitemap_submissions_id_seq'),
  sitemap_url text not null,
  submitted_at timestamptz not null default now(),
  http_status integer not null,
  response_text text
);
alter sequence public.google_sitemap_submissions_id_seq owned by public.google_sitemap_submissions.id;

create table if not exists public.messages (
  id bigint primary key,
  name text not null check (char_length(name) between 2 and 80),
  phone text check (phone is null or char_length(phone)<=20),
  email text check (email is null or char_length(email)<=200),
  body text not null check (char_length(body) between 2 and 1000),
  reply text check (reply is null or char_length(reply)<=1000),
  replied_by text,
  replied_at timestamptz,
  status text not null default 'new' check (status in ('new','replied','closed')),
  created_at timestamptz not null default now()
);

create table if not exists public.mpesa_c2b_payments (
  id bigint primary key,
  created_at timestamptz not null default now(),
  trans_id text not null unique check (char_length(trans_id) between 5 and 40),
  trans_time text,
  amount numeric not null check (amount>=0),
  bill_ref text,
  msisdn text,
  payer_name text,
  short_code text,
  env text not null default 'sandbox' check (env in ('sandbox','production'))
);

create table if not exists public.mpesa_payments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  order_ref text not null references public.orders(ref) on delete cascade,
  phone text not null check (char_length(phone) between 10 and 15),
  amount integer not null check (amount>0),
  checkout_request_id text not null unique,
  merchant_request_id text,
  status text not null default 'pending' check (status in ('pending','success','failed','cancelled','timeout')),
  result_code integer,
  result_desc text,
  mpesa_receipt text unique,
  paid_amount numeric,
  paid_at timestamptz,
  raw jsonb
);
create index if not exists mpesa_payments_ref_idx on public.mpesa_payments(order_ref);
create index if not exists mpesa_payments_phone_created_idx on public.mpesa_payments(phone,created_at desc);

create table if not exists public.order_notifications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  order_ref text not null,
  status text not null,
  recipient_type text not null check (recipient_type in ('customer','admin','seller')),
  recipient_email text not null,
  seller_id uuid references public.sellers(id) on delete set null,
  success boolean not null default true,
  error text,
  sent_at timestamptz not null default now()
);
create unique index if not exists order_notifications_once_key on public.order_notifications(order_id,status,lower(recipient_email));
create index if not exists order_notifications_order_idx on public.order_notifications(order_id,sent_at desc);

create table if not exists public.reviews (
  id bigint primary key,
  user_id uuid,
  order_ref text,
  product_name text,
  rating integer check (rating between 1 and 5),
  body text,
  reviewer text,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists public.search_logs (
  id bigint primary key,
  term text not null check (char_length(term) between 2 and 80),
  results integer not null default 0 check (results between 0 and 5000),
  source text not null default 'typed' check (char_length(source) between 1 and 30),
  session_id text check (session_id is null or char_length(session_id)<=40),
  page text check (page is null or char_length(page)<=80),
  created_at timestamptz not null default now()
);
create index if not exists search_logs_created_at_idx on public.search_logs(created_at desc);

create table if not exists public.search_performance_daily (
  property text not null,
  day date not null,
  clicks integer not null,
  impressions integer not null,
  position double precision not null,
  synced_at timestamptz not null default now(),
  primary key(property,day)
);
create table if not exists public.search_performance_details (
  property text not null,
  day date not null,
  query text not null,
  page text not null,
  clicks integer not null,
  impressions integer not null,
  position double precision not null,
  synced_at timestamptz not null default now(),
  primary key(property,day,query,page)
);
create table if not exists public.search_performance_pages (
  property text not null,
  day date not null,
  page text not null,
  clicks integer not null,
  impressions integer not null,
  position double precision not null,
  synced_at timestamptz not null default now(),
  primary key(property,day,page)
);

create table if not exists public.seo_audits (
  id bigint primary key default nextval('public.seo_audits_id_seq'),
  audit_date date not null default current_date,
  source text not null,
  issue_count integer not null default 0,
  report_markdown text not null default '',
  metrics jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists seo_audits_date_idx on public.seo_audits(audit_date desc);
alter sequence public.seo_audits_id_seq owned by public.seo_audits.id;

create table if not exists public.service_catalog (
  slug text primary key,
  active boolean not null default true,
  price_min numeric check (price_min is null or price_min>=0),
  price_max numeric check (price_max is null or price_max>=0),
  price_open boolean,
  price_note text,
  headline text,
  notice text,
  cover_url text,
  updated_by text,
  updated_at timestamptz not null default now(),
  check (price_min is null or price_max is null or price_min<=price_max)
);

create table if not exists public.service_posts (
  id uuid primary key default gen_random_uuid(),
  service_slug text,
  kind text not null default 'update' check (kind in ('update','completed','before_after','tip','offer')),
  title text not null check (char_length(title) between 1 and 140),
  town text,
  body text check (body is null or char_length(body)<=2000),
  media jsonb not null default '[]'::jsonb check (jsonb_typeof(media)='array'),
  published boolean not null default true,
  pinned boolean not null default false,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.service_quotes (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique check (ref ~ '^SQ-[A-Z0-9]{6}$'),
  created_at timestamptz not null default now(),
  user_id text,
  service_id text not null check (char_length(service_id) between 2 and 60),
  service_name text not null check (char_length(service_name) between 2 and 160),
  customer_name text not null check (char_length(customer_name) between 2 and 120),
  phone text not null check (phone ~ '^\+254[17][0-9]{8}$'),
  email text check (email is null or char_length(email)<=150),
  county text check (county is null or char_length(county)<=60),
  location text not null check (char_length(location) between 2 and 200),
  property_type text check (property_type is null or char_length(property_type)<=60),
  preferred_date date,
  preferred_slot text check (preferred_slot is null or char_length(preferred_slot)<=40),
  details text check (details is null or char_length(details)<=1000),
  status text not null default 'new' check (status in ('new','contacted','quoted','won','lost')),
  quote_amount numeric check (quote_amount is null or quote_amount>=0),
  staff_notes text check (staff_notes is null or char_length(staff_notes)<=2000),
  handled_by text,
  handled_at timestamptz
);
create index if not exists service_quotes_created_idx on public.service_quotes(created_at desc);
create index if not exists service_quotes_status_idx on public.service_quotes(status);

-- Advance generated identifiers after mirror inserts so new local records cannot collide.
create or replace function public.advance_admin_mirror_sequences()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare v bigint;
begin
  select coalesce(max(id),0) into v from public.advert_publish_audit;
  if v>0 then perform setval('public.advert_publish_audit_id_seq',v,true);
  else perform setval('public.advert_publish_audit_id_seq',1,false); end if;
  select coalesce(max(id),0) into v from public.google_sitemap_submissions;
  if v>0 then perform setval('public.google_sitemap_submissions_id_seq',v,true);
  else perform setval('public.google_sitemap_submissions_id_seq',1,false); end if;
  select coalesce(max(id),0) into v from public.seo_audits;
  if v>0 then perform setval('public.seo_audits_id_seq',v,true);
  else perform setval('public.seo_audits_id_seq',1,false); end if;
  select coalesce(max((substring(ref from '-([0-9]+)$'))::bigint),0) into v from public.client_quotations;
  if v>0 then perform setval('public.client_quotation_seq',v,true);
  else perform setval('public.client_quotation_seq',1,false); end if;
end;
$$;
revoke all on function public.advance_admin_mirror_sequences() from public, anon, authenticated;
grant execute on function public.advance_admin_mirror_sequences() to service_role;

alter table public.advert_drafts enable row level security;
alter table public.advert_publish_audit enable row level security;
alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;
alter table public.client_quotations enable row level security;
alter table public.content_topics enable row level security;
alter table public.google_index_inspections enable row level security;
alter table public.google_product_sitemap_urls enable row level security;
alter table public.google_sitemap_submissions enable row level security;
alter table public.messages enable row level security;
alter table public.mpesa_c2b_payments enable row level security;
alter table public.mpesa_payments enable row level security;
alter table public.order_notifications enable row level security;
alter table public.reviews enable row level security;
alter table public.search_logs enable row level security;
alter table public.search_performance_daily enable row level security;
alter table public.search_performance_details enable row level security;
alter table public.search_performance_pages enable row level security;
alter table public.seo_audits enable row level security;
alter table public.service_catalog enable row level security;
alter table public.service_posts enable row level security;
alter table public.service_quotes enable row level security;

revoke all on table public.advert_drafts,public.advert_publish_audit,public.chat_conversations,public.chat_messages,
  public.client_quotations,public.content_topics,public.google_index_inspections,public.google_product_sitemap_urls,
  public.google_sitemap_submissions,public.messages,public.mpesa_c2b_payments,public.mpesa_payments,
  public.order_notifications,public.reviews,public.search_logs,public.search_performance_daily,
  public.search_performance_details,public.search_performance_pages,public.seo_audits,public.service_catalog,
  public.service_posts,public.service_quotes from anon,authenticated;
grant all on table public.advert_drafts,public.advert_publish_audit,public.chat_conversations,public.chat_messages,
  public.client_quotations,public.content_topics,public.google_index_inspections,public.google_product_sitemap_urls,
  public.google_sitemap_submissions,public.messages,public.mpesa_c2b_payments,public.mpesa_payments,
  public.order_notifications,public.reviews,public.search_logs,public.search_performance_daily,
  public.search_performance_details,public.search_performance_pages,public.seo_audits,public.service_catalog,
  public.service_posts,public.service_quotes to service_role;
grant usage,select on sequence public.advert_publish_audit_id_seq,public.google_sitemap_submissions_id_seq,
  public.seo_audits_id_seq,public.client_quotation_seq to service_role;
))::bigint),0) into v from public.client_quotations;
  if v>0 then perform setval('public.client_quotation_seq',v,true);
  else perform setval('public.client_quotation_seq',1,false); end if;
end;
$$;
revoke all on function public.advance_admin_mirror_sequences() from public, anon, authenticated;
grant execute on function public.advance_admin_mirror_sequences() to service_role;

alter table public.advert_drafts enable row level security;
alter table public.advert_publish_audit enable row level security;
alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;
alter table public.client_quotations enable row level security;
alter table public.content_topics enable row level security;
alter table public.google_index_inspections enable row level security;
alter table public.google_product_sitemap_urls enable row level security;
alter table public.google_sitemap_submissions enable row level security;
alter table public.messages enable row level security;
alter table public.mpesa_c2b_payments enable row level security;
alter table public.mpesa_payments enable row level security;
alter table public.order_notifications enable row level security;
alter table public.reviews enable row level security;
alter table public.search_logs enable row level security;
alter table public.search_performance_daily enable row level security;
alter table public.search_performance_details enable row level security;
alter table public.search_performance_pages enable row level security;
alter table public.seo_audits enable row level security;
alter table public.service_catalog enable row level security;
alter table public.service_posts enable row level security;
alter table public.service_quotes enable row level security;

revoke all on table public.advert_drafts,public.advert_publish_audit,public.chat_conversations,public.chat_messages,
  public.client_quotations,public.content_topics,public.google_index_inspections,public.google_product_sitemap_urls,
  public.google_sitemap_submissions,public.messages,public.mpesa_c2b_payments,public.mpesa_payments,
  public.order_notifications,public.reviews,public.search_logs,public.search_performance_daily,
  public.search_performance_details,public.search_performance_pages,public.seo_audits,public.service_catalog,
  public.service_posts,public.service_quotes from anon,authenticated;
grant all on table public.advert_drafts,public.advert_publish_audit,public.chat_conversations,public.chat_messages,
  public.client_quotations,public.content_topics,public.google_index_inspections,public.google_product_sitemap_urls,
  public.google_sitemap_submissions,public.messages,public.mpesa_c2b_payments,public.mpesa_payments,
  public.order_notifications,public.reviews,public.search_logs,public.search_performance_daily,
  public.search_performance_details,public.search_performance_pages,public.seo_audits,public.service_catalog,
  public.service_posts,public.service_quotes to service_role;
grant usage,select on sequence public.advert_publish_audit_id_seq,public.google_sitemap_submissions_id_seq,
  public.seo_audits_id_seq,public.client_quotation_seq to service_role;
