-- Adds an authenticated STK request registration RPC using the existing worker token
-- and order/phone/amount authorization policy.
create or replace function public.mpesa_stk_record_start(
 p_token text,p_order_ref text,p_phone text,p_amount integer,
 p_checkout_request_id text,p_merchant_request_id text
) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare v_auth jsonb;
begin
 v_auth:=public.mpesa_worker_authorize(p_token,p_order_ref,p_phone,p_amount);
 if coalesce((v_auth->>'ok')::boolean,false) is not true then return v_auth; end if;
 if coalesce(p_checkout_request_id,'')='' then return jsonb_build_object('ok',false,'reason','Missing Safaricom checkout reference'); end if;
 insert into public.mpesa_stk_requests(order_ref,phone,amount,checkout_request_id,merchant_request_id,status)
 values(trim(p_order_ref),'254'||right(regexp_replace(p_phone,'[^0-9]','','g'),9),p_amount,p_checkout_request_id,p_merchant_request_id,'PENDING');
 return jsonb_build_object('ok',true,'checkout_request_id',p_checkout_request_id);
exception when unique_violation then return jsonb_build_object('ok',false,'reason','Checkout reference already recorded');
end $$;
revoke all on function public.mpesa_stk_record_start(text,text,text,integer,text,text) from public,anon,authenticated;
grant execute on function public.mpesa_stk_record_start(text,text,text,integer,text,text) to service_role;
