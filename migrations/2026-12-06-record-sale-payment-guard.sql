-- Prevent even a staff-only RPC call from recording inventory/sales before M-Pesa is verified.
-- Applied to Neon production on 2026-12-06; retained here as the versioned source of truth.
CREATE OR REPLACE FUNCTION public.record_sale(p_ref text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE o public.orders%rowtype; item jsonb; pid text; q integer; p public.products%rowtype; n integer:=0;
BEGIN
 IF NOT public.is_store_admin() THEN RAISE EXCEPTION 'not authorized'; END IF;
 SELECT * INTO o FROM public.orders WHERE ref=p_ref FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'reason','Order not found'); END IF;
 IF o.status<>'paid' THEN RETURN jsonb_build_object('ok',false,'reason','Only confirmed orders can be recorded as sales'); END IF;
 IF NOT coalesce(o.pay_verified,false) THEN
   RETURN jsonb_build_object('ok',false,'reason','Payment must be verified before recording a sale');
 END IF;
 IF o.sales_recorded THEN RETURN jsonb_build_object('ok',true,'already_recorded',true); END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(coalesce(o.items,'[]'::jsonb))
 LOOP
   pid:=nullif(item->>'product_id',''); q:=coalesce((item->>'qty')::integer,0);
   IF pid IS NULL OR q<1 THEN CONTINUE; END IF;
   SELECT * INTO p FROM public.products WHERE id=pid FOR UPDATE;
   IF NOT FOUND THEN CONTINUE; END IF;
   INSERT INTO public.sales(order_ref,product_id,product_code,product_name,qty,unit_price,line_total)
   VALUES(o.ref,p.id,p.product_code,p.name,q,coalesce((item->>'price')::numeric,p.price),coalesce((item->>'total')::numeric,p.price*q))
   ON CONFLICT(order_ref,product_id) DO NOTHING;
   IF FOUND THEN UPDATE public.products SET stock=greatest(0,stock-q) WHERE id=p.id; n:=n+1; END IF;
 END LOOP;
 UPDATE public.orders SET sales_recorded=true WHERE ref=o.ref;
 RETURN jsonb_build_object('ok',true,'lines_recorded',n);
END
$function$;
