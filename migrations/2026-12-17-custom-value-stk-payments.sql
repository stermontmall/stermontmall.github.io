-- Secure custom-value M-PESA orders for off-catalogue purchases.
CREATE OR REPLACE FUNCTION public.create_custom_payment_order(
 p_token text,p_ref text,p_customer_name text,p_phone text,p_email text,p_notes text,p_amount integer
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','public'
AS $function$
DECLARE v_phone text; v_existing public.orders%rowtype; v_items jsonb;
BEGIN
 IF p_token IS NULL OR NOT EXISTS (
  SELECT 1 FROM private.mpesa_worker_auth a WHERE a.singleton
   AND a.token_sha256=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
 ) THEN RAISE EXCEPTION 'Unauthorized' USING errcode='42501'; END IF;
 IF char_length(trim(coalesce(p_ref,'')))<3 OR char_length(p_ref)>30 OR p_ref !~ '^[A-Za-z0-9_-]{3,30}$' THEN
  RETURN jsonb_build_object('ok',false,'reason','Invalid payment reference.');
 END IF;
 IF char_length(trim(coalesce(p_customer_name,'')))<2 OR char_length(p_customer_name)>120 THEN
  RETURN jsonb_build_object('ok',false,'reason','Enter your full name.');
 END IF;
 v_phone:=right(regexp_replace(coalesce(p_phone,''),'[^0-9]','','g'),9);
 IF v_phone !~ '^[17][0-9]{8}$' THEN RETURN jsonb_build_object('ok',false,'reason','Enter a valid Kenyan M-PESA phone number.'); END IF;
 IF p_email IS NOT NULL AND (char_length(p_email)>200 OR p_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$') THEN
  RETURN jsonb_build_object('ok',false,'reason','Enter a valid email address.');
 END IF;
 IF p_notes IS NOT NULL AND char_length(p_notes)>160 THEN RETURN jsonb_build_object('ok',false,'reason','Payment description is too long.'); END IF;
 IF p_amount IS NULL OR p_amount<5 OR p_amount>250000 THEN
  RETURN jsonb_build_object('ok',false,'reason','Custom M-PESA payments must be between KSh 5 and KSh 250,000.');
 END IF;
 SELECT * INTO v_existing FROM public.orders WHERE upper(ref)=upper(trim(p_ref)) LIMIT 1;
 IF FOUND THEN
  IF right(regexp_replace(v_existing.phone,'[^0-9]','','g'),9)=v_phone AND v_existing.subtotal=p_amount
    AND v_existing.items->0->>'custom_payment'='true' THEN
   RETURN jsonb_build_object('ok',true,'ref',v_existing.ref,'subtotal',v_existing.subtotal,'items',v_existing.items,'existing',true);
  END IF;
  RETURN jsonb_build_object('ok',false,'reason','That payment reference is already in use.');
 END IF;
 v_items:=jsonb_build_array(jsonb_build_object('name',coalesce(nullif(trim(coalesce(p_notes,'')),''),'Custom payment (unlisted item)'),
  'qty',1,'price',p_amount,'total',p_amount,'custom_payment',true));
 INSERT INTO public.orders(ref,user_id,customer_name,phone,email,method,county,address,notes,items,subtotal,status,stage,pay_code,pay_amount,pay_verified,voucher_code,discount)
 VALUES(trim(p_ref),NULL,trim(p_customer_name),'+254'||v_phone,nullif(lower(trim(coalesce(p_email,''))),''),'pickup',NULL,NULL,
  nullif(trim(coalesce(p_notes,'')),''),v_items,p_amount,'pending','pending',NULL,p_amount,false,NULL,0);
 RETURN jsonb_build_object('ok',true,'ref',trim(p_ref),'subtotal',p_amount,'items',v_items);
EXCEPTION WHEN unique_violation THEN
 SELECT * INTO v_existing FROM public.orders WHERE upper(ref)=upper(trim(p_ref)) LIMIT 1;
 IF FOUND AND right(regexp_replace(v_existing.phone,'[^0-9]','','g'),9)=v_phone AND v_existing.subtotal=p_amount
  AND v_existing.items->0->>'custom_payment'='true' THEN
  RETURN jsonb_build_object('ok',true,'ref',v_existing.ref,'subtotal',v_existing.subtotal,'items',v_existing.items,'existing',true);
 END IF;
 RETURN jsonb_build_object('ok',false,'reason','That payment reference is already in use.');
END
$function$;
REVOKE ALL ON FUNCTION public.create_custom_payment_order(text,text,text,text,text,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_custom_payment_order(text,text,text,text,text,text,integer) TO anon,service_role;