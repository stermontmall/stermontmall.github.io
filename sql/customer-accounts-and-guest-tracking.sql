-- Additive Stermont Arcade customer-account and guest-tracking upgrade.
-- Customer orders are linked server-side using auth.user_id() from a verified Neon Auth JWT.
-- Guest orders remain available and can be tracked with order reference + phone OR email.
-- A guest order can be claimed only by a signed-in user with a verified email matching the
-- order email and a matching checkout phone number. my_orders() returns no addresses,
-- payment codes, or customer phone numbers.
CREATE OR REPLACE FUNCTION public.create_guest_order(p_ref text, p_customer_name text, p_phone text, p_email text, p_method text, p_county text, p_address text, p_notes text, p_items jsonb, p_pay_code text, p_pay_amount numeric, p_voucher_code text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
 item jsonb; product_row public.products%rowtype; safe_items jsonb := '[]'::jsonb;
 qty integer; product_id text; line_total integer; item_total integer := 0;
 delivery_fee integer := 0; discount integer := 0; final_total integer;
 v public.vouchers%rowtype; phone_digits text; pay_code_clean text;
BEGIN
 IF char_length(trim(coalesce(p_ref,''))) < 3 OR char_length(p_ref) > 30 THEN
   RETURN jsonb_build_object('ok',false,'reason','Invalid order reference.');
 END IF;
 IF char_length(trim(coalesce(p_customer_name,''))) < 2 OR char_length(p_customer_name) > 120 THEN
   RETURN jsonb_build_object('ok',false,'reason','Enter your full name.');
 END IF;
 phone_digits := right(regexp_replace(coalesce(p_phone,''),'\D','','g'),9);
 IF char_length(phone_digits) <> 9 OR phone_digits !~ '^[17][0-9]{8}$' THEN
   RETURN jsonb_build_object('ok',false,'reason','Enter a valid Kenyan phone number.');
 END IF;
 IF p_email IS NOT NULL AND (char_length(p_email)>200 OR p_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$') THEN
   RETURN jsonb_build_object('ok',false,'reason','Enter a valid email address.');
 END IF;
 IF coalesce(p_method,'') NOT IN ('pickup','delivery') THEN
   RETURN jsonb_build_object('ok',false,'reason','Choose a valid delivery method.');
 END IF;
 IF p_method='delivery' AND (coalesce(trim(p_county),'')='' OR coalesce(trim(p_address),'')='') THEN
   RETURN jsonb_build_object('ok',false,'reason','Enter your delivery county and address.');
 END IF;
 IF (p_address IS NOT NULL AND char_length(p_address)>200) OR (p_county IS NOT NULL AND char_length(p_county)>60) OR (p_notes IS NOT NULL AND char_length(p_notes)>500) THEN
   RETURN jsonb_build_object('ok',false,'reason','One of the order details is too long.');
 END IF;
 pay_code_clean := upper(regexp_replace(trim(coalesce(p_pay_code,'')),'\s+','','g'));
 IF char_length(pay_code_clean)<4 OR char_length(pay_code_clean)>120 OR coalesce(p_pay_amount,0)<=0 THEN
   RETURN jsonb_build_object('ok',false,'reason','Enter your payment reference and the amount paid.');
 END IF;
 IF EXISTS (SELECT 1 FROM public.orders o WHERE upper(o.pay_code)=pay_code_clean) THEN
   RETURN jsonb_build_object('ok',false,'reason','This payment code has already been used on another order. Check your M-Pesa SMS or receipt.');
 END IF;
 IF EXISTS (SELECT 1 FROM public.orders o WHERE upper(o.ref)=upper(trim(p_ref))) THEN
   RETURN jsonb_build_object('ok',false,'reason','That order reference already exists. Please try again.');
 END IF;
 IF p_items IS NULL OR jsonb_typeof(p_items)<>'array' THEN
   RETURN jsonb_build_object('ok',false,'reason','Your cart is empty or invalid.');
 END IF;
 IF jsonb_array_length(p_items)<1 OR jsonb_array_length(p_items)>59 THEN
   RETURN jsonb_build_object('ok',false,'reason','Your cart is empty or contains too many items.');
 END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(p_items)
 LOOP
   product_id := trim(coalesce(item->>'product_id',''));
   qty := coalesce((item->>'qty')::integer,0);
   IF product_id='' OR qty<1 OR qty>99 THEN
     RETURN jsonb_build_object('ok',false,'reason','A cart item is invalid. Please return to the shop and add it again.');
   END IF;
   SELECT * INTO product_row FROM public.products p WHERE p.id=product_id AND p.active=true AND p.stock>0 LIMIT 1;
   IF NOT FOUND THEN
     RETURN jsonb_build_object('ok',false,'reason','One of the products is no longer available. Please refresh your cart.');
   END IF;
   IF product_row.stock < qty THEN
     RETURN jsonb_build_object('ok',false,'reason','There is not enough stock for '||product_row.name||'. Please reduce the quantity.');
   END IF;
   line_total := round(product_row.price * qty)::integer;
   item_total := item_total + line_total;
   safe_items := safe_items || jsonb_build_array(jsonb_build_object(
     'product_id',product_row.id,'product_code',product_row.product_code,
     'name',product_row.name,'qty',qty,'price',round(product_row.price)::integer,'total',line_total
   ));
 END LOOP;
 IF p_method='delivery' THEN
   SELECT df.fee INTO delivery_fee FROM public.delivery_fees df WHERE df.county=trim(coalesce(p_county,'')) AND df.active; IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'reason','We could not find a delivery fee for that county. Please choose your county again.'); END IF;
   IF delivery_fee>0 THEN
     safe_items := safe_items || jsonb_build_array(jsonb_build_object('name','Delivery fee ('||trim(p_county)||')','qty',1,'price',delivery_fee,'total',delivery_fee));
   END IF;
 END IF;
 IF nullif(trim(coalesce(p_voucher_code,'')),'') IS NOT NULL THEN
   SELECT * INTO v FROM public.vouchers WHERE code=upper(trim(p_voucher_code)) AND active=true FOR UPDATE;
   IF NOT FOUND OR (v.starts_at IS NOT NULL AND v.starts_at>now()) OR (v.expires_at IS NOT NULL AND v.expires_at<now())
      OR (v.max_uses IS NOT NULL AND v.uses>=v.max_uses) OR item_total<v.min_subtotal
      OR (v.phone_suffix IS NOT NULL AND phone_digits<>v.phone_suffix) THEN
     RETURN jsonb_build_object('ok',false,'reason','That voucher is no longer valid for this order.');
   END IF;
   discount := CASE WHEN v.discount_type='percent' THEN round(item_total*v.discount_value/100.0)::integer ELSE v.discount_value END;
   IF v.max_discount IS NOT NULL THEN discount:=least(discount,v.max_discount); END IF;
   discount:=greatest(0,least(discount,item_total));
   UPDATE public.vouchers SET uses=uses+1 WHERE id=v.id;
 END IF;
 final_total := greatest(0,item_total+delivery_fee-discount);
 INSERT INTO public.orders(ref,user_id,customer_name,phone,email,method,county,address,notes,items,subtotal,status,stage,pay_code,pay_amount,pay_verified,voucher_code,discount)
 VALUES(trim(p_ref),auth.user_id(),trim(p_customer_name),'+254'||phone_digits,nullif(lower(trim(coalesce(p_email,''))),''),p_method,
        nullif(trim(coalesce(p_county,'')),''),nullif(trim(coalesce(p_address,'')),''),nullif(trim(coalesce(p_notes,'')),''),safe_items,
        final_total,'pending','pending',pay_code_clean,p_pay_amount,false,nullif(upper(trim(coalesce(p_voucher_code,''))),''),discount);
 RETURN jsonb_build_object('ok',true,'ref',trim(p_ref),'subtotal',final_total,'items',safe_items);
EXCEPTION WHEN unique_violation THEN
 RETURN jsonb_build_object('ok',false,'reason','This payment code or order reference has already been used. Please check and try again.');
END
$function$
;
CREATE OR REPLACE FUNCTION public.track_order(p_ref text,p_phone text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','public'
AS $function$
 SELECT coalesce((SELECT jsonb_build_object('ok',true,'found',true,'ref',o.ref,'status',o.status,'stage',o.stage,'method',o.method,'county',o.county,'subtotal',o.subtotal,'created_at',o.created_at,
 'items',(SELECT coalesce(jsonb_agg(jsonb_build_object('name',x->>'name','qty',x->'qty')),'[]'::jsonb) FROM jsonb_array_elements(o.items) x),
 'tracking',jsonb_build_object('courier',o.courier,'tracking_code',o.tracking_code,'eta',o.eta,'note',o.tracking_note),
 'reason',CASE WHEN o.status='declined' THEN o.decline_reason END,
 'events',(SELECT coalesce(jsonb_agg(jsonb_build_object('stage',e.stage,'note',e.note,'at',e.created_at) ORDER BY e.created_at),'[]'::jsonb) FROM public.order_events e WHERE e.order_id=o.id AND e.public_visible))
 FROM public.orders o WHERE upper(o.ref)=upper(trim(coalesce(p_ref,'')))
 AND CASE WHEN position('@' in trim(coalesce(p_phone,'')))>0 THEN lower(coalesce(o.email,''))=lower(trim(p_phone))
 ELSE length(regexp_replace(coalesce(p_phone,''),'\D','','g'))>=9 AND right(regexp_replace(o.phone,'\D','','g'),9)=right(regexp_replace(p_phone,'\D','','g'),9) END LIMIT 1),
 jsonb_build_object('ok',false,'found',false,'reason','We could not find an order with those details.'));
$function$;
CREATE OR REPLACE FUNCTION public.my_orders()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','public'
AS $function$
 SELECT coalesce(jsonb_agg(jsonb_build_object('ref',o.ref,'status',o.status,'stage',o.stage,'method',o.method,'county',o.county,'subtotal',o.subtotal,'created_at',o.created_at,'items',o.items,
 'tracking',jsonb_build_object('courier',o.courier,'tracking_code',o.tracking_code,'eta',o.eta,'note',o.tracking_note),
 'events',(SELECT coalesce(jsonb_agg(jsonb_build_object('stage',e.stage,'note',e.note,'at',e.created_at) ORDER BY e.created_at),'[]'::jsonb) FROM public.order_events e WHERE e.order_id=o.id AND e.public_visible)) ORDER BY o.created_at DESC),'[]'::jsonb)
 FROM public.orders o WHERE o.user_id=auth.user_id();
$function$;
CREATE OR REPLACE FUNCTION public.claim_order(p_ref text,p_phone text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','public','neon_auth'
AS $function$
DECLARE v_user_id text:=auth.user_id(); v_email text;
BEGIN
 IF v_user_id IS NULL THEN RETURN jsonb_build_object('ok',false,'reason','Sign in to your verified customer account first.'); END IF;
 SELECT u.email INTO v_email FROM neon_auth."user" u WHERE u.id::text=v_user_id AND u."emailVerified"=true;
 IF v_email IS NULL THEN RETURN jsonb_build_object('ok',false,'reason','Verify your account email before linking a guest order.'); END IF;
 UPDATE public.orders o SET user_id=v_user_id WHERE upper(o.ref)=upper(trim(coalesce(p_ref,'')))
 AND right(regexp_replace(o.phone,'\D','','g'),9)=right(regexp_replace(coalesce(p_phone,''),'\D','','g'),9)
 AND lower(coalesce(o.email,''))=lower(v_email) AND o.user_id IS NULL;
 IF FOUND THEN RETURN jsonb_build_object('ok',true,'ref',upper(trim(p_ref)),'linked',true); END IF;
 IF EXISTS(SELECT 1 FROM public.orders o WHERE upper(o.ref)=upper(trim(coalesce(p_ref,''))) AND o.user_id=v_user_id)
 THEN RETURN jsonb_build_object('ok',true,'ref',upper(trim(p_ref)),'linked',false,'already_linked',true); END IF;
 RETURN jsonb_build_object('ok',false,'reason','We could not verify this order. Check the order reference, checkout phone and verified account email.');
END
$function$;
GRANT EXECUTE ON FUNCTION public.create_guest_order(text,text,text,text,text,text,text,text,jsonb,text,numeric,text) TO anonymous, authenticated;
GRANT EXECUTE ON FUNCTION public.track_order(text,text) TO anonymous, authenticated;
REVOKE ALL ON FUNCTION public.my_orders() FROM PUBLIC, anonymous;
GRANT EXECUTE ON FUNCTION public.my_orders() TO authenticated;
REVOKE ALL ON FUNCTION public.claim_order(text,text) FROM PUBLIC, anonymous;
GRANT EXECUTE ON FUNCTION public.claim_order(text,text) TO authenticated;
