-- Supabase source-of-truth migration for Daraja STK Push.
-- Applied to project wuuufrmsngawrmgxzlfm; this file records the reviewed migration.
begin;
drop index if exists public.orders_pay_code_unique_idx;
create unique index if not exists orders_pay_code_verified_unique_idx
  on public.orders (upper(btrim(pay_code)))
  where pay_code is not null and btrim(pay_code) <> '' and pay_verified = true;
create table if not exists public.mpesa_stk_requests (
  id uuid primary key default gen_random_uuid(),
  order_ref text not null references public.orders(ref) on update cascade on delete restrict,
  merchant_request_id text,
  checkout_request_id text not null unique,
  phone text not null,
  amount integer not null check (amount > 0),
  status text not null default 'PENDING' check (status in ('PENDING','SUCCESS','FAILED','CANCELLED','TIMEOUT')),
  result_code integer, result_desc text, mpesa_receipt_number text unique, raw_callback jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists mpesa_stk_requests_order_ref_idx on public.mpesa_stk_requests(order_ref,created_at desc);
create or replace function public.process_mpesa_stk_callback(
 p_checkout_request_id text,p_result_code integer,p_result_desc text,
 p_receipt text default null,p_paid_amount numeric default null,p_raw_callback jsonb default null
) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare v_req public.mpesa_stk_requests%rowtype; v_receipt text:=upper(btrim(coalesce(p_receipt,''))); v_status text;
begin
 select * into v_req from public.mpesa_stk_requests where checkout_request_id=p_checkout_request_id for update;
 if not found then return jsonb_build_object('ok',false,'reason','Unknown CheckoutRequestID'); end if;
 if v_req.status in ('SUCCESS','FAILED','CANCELLED','TIMEOUT') then return jsonb_build_object('ok',true,'idempotent',true,'status',v_req.status); end if;
 if p_result_code is distinct from 0 then
  v_status:=case p_result_code when 1032 then 'CANCELLED' when 1037 then 'TIMEOUT' else 'FAILED' end;
  update public.mpesa_stk_requests set status=v_status,result_code=p_result_code,result_desc=left(coalesce(p_result_desc,''),500),raw_callback=p_raw_callback,updated_at=now() where id=v_req.id;
  return jsonb_build_object('ok',true,'paid',false,'status',v_status);
 end if;
 if v_receipt='' or p_paid_amount is null or p_paid_amount<v_req.amount then
  update public.mpesa_stk_requests set status='FAILED',result_code=p_result_code,result_desc='Receipt missing or paid amount below expected order amount.',raw_callback=p_raw_callback,updated_at=now() where id=v_req.id;
  return jsonb_build_object('ok',false,'reason','Receipt or amount validation failed');
 end if;
 if exists(select 1 from public.orders o where o.pay_verified and upper(btrim(o.pay_code))=v_receipt)
  or exists(select 1 from public.mpesa_stk_requests r where r.id<>v_req.id and r.mpesa_receipt_number=v_receipt) then
  update public.mpesa_stk_requests set status='FAILED',result_code=p_result_code,result_desc='Duplicate M-Pesa receipt.',raw_callback=p_raw_callback,updated_at=now() where id=v_req.id;
  return jsonb_build_object('ok',false,'reason','Duplicate receipt');
 end if;
 update public.orders set status='paid',pay_code=v_receipt,pay_amount=p_paid_amount,pay_verified=true,updated_at=now()
  where ref=v_req.order_ref and pay_verified=false and subtotal<=p_paid_amount;
 if not found then
  update public.mpesa_stk_requests set status='FAILED',result_code=p_result_code,result_desc='Order missing, already paid, or amount validation failed.',raw_callback=p_raw_callback,updated_at=now() where id=v_req.id;
  return jsonb_build_object('ok',false,'reason','Order validation failed');
 end if;
 update public.mpesa_stk_requests set status='SUCCESS',result_code=0,result_desc=left(coalesce(p_result_desc,''),500),mpesa_receipt_number=v_receipt,raw_callback=p_raw_callback,updated_at=now() where id=v_req.id;
 return jsonb_build_object('ok',true,'paid',true,'status','SUCCESS','receipt',v_receipt);
end; $$;
revoke all on function public.process_mpesa_stk_callback(text,integer,text,text,numeric,jsonb) from public,anon,authenticated;
grant execute on function public.process_mpesa_stk_callback(text,integer,text,text,numeric,jsonb) to service_role;
commit;
