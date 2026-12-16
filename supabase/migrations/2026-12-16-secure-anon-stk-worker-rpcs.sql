-- Allow the Cloudflare Worker to call the guarded RPCs using the existing
-- SUPABASE_RPC_TOKEN secret. The token is checked against its SHA-256 digest
-- in private.mpesa_worker_auth; anon grants do not bypass this check.
create or replace function public.mpesa_stk_callback_worker(
 p_token text,p_checkout_request_id text,p_result_code integer,p_result_desc text,
 p_receipt text,p_paid_amount numeric,p_raw_callback jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if p_token is null or not exists(
  select 1 from private.mpesa_worker_auth a
  where a.singleton and a.token_sha256=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
 ) then raise exception 'Unauthorized' using errcode='42501'; end if;
 return public.process_mpesa_stk_callback(p_checkout_request_id,p_result_code,p_result_desc,p_receipt,p_paid_amount,p_raw_callback);
end $$;
revoke all on function public.mpesa_stk_callback_worker(text,text,integer,text,text,numeric,jsonb) from public,authenticated;
grant execute on function public.mpesa_stk_callback_worker(text,text,integer,text,text,numeric,jsonb) to anon,service_role;
grant execute on function public.mpesa_stk_record_start(text,text,text,integer,text,text) to anon,service_role;
