-- Reject sale recording for legacy order lines that cannot be tied to a real catalogue row.
-- Applied to Neon production on 2026-12-06; this file preserves the deployed function definition.
CREATE OR REPLACE FUNCTION public.record_sale(p_ref text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
 o public.orders%rowtype;
 item jsonb;
 pid text;
 q integer;
 p public.products%rowtype;
 n integer:=0;
 sale_count integer:=0;
BEGIN
 IF NOT public.is_store_admin() THEN RAISE EXCEPTION 'not authorized'; END IF;
 SELECT * INTO o FROM public.orders WHERE ref=p_ref FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'reason','Order not found'); END IF;
 IF o.status<>'paid' THEN RETURN jsonb_build_object('ok',false,'reason','Only confirmed orders can be recorded as sales'); END IF;
 IF NOT coalesce(o.pay_verified,false) THEN
   RETURN jsonb_build_object('ok',false,'reason','Payment must be verified before recording a sale');
 END IF;
 IF o.sales_recorded THEN RETURN jsonb_build_object('ok',true,'already_recorded',true); END IF;

 -- Validate every product line before inserting anything. Legacy orders may have name/price only;
 -- never mark those as recorded or decrement stock against a guessed product.
 FOR item IN SELECT value FROM jsonb_array_elements(coalesce(o.items,'[]'::jsonb))
 LOOP
   IF lower(coalesce(item->>'name','')) LIKE 'delivery fee%' THEN CONTINUE; END IF;
   pid:=nullif(trim(coalesce(item->>'product_id','')),'');
   q:=coalesce((item->>'qty')::integer,0);
   IF pid IS NULL THEN
     RETURN jsonb_build_object('ok',false,'reason','This legacy order contains a product line without a product ID. Map it to the correct catalogue item before recording the sale.');
   END IF;
   IF q<1 THEN
     RETURN jsonb_build_object('ok',false,'reason','This order contains an invalid product quantity. Review the order lines before recording the sale.');
   END IF;
   IF NOT EXISTS (SELECT 1 FROM public.products WHERE id=pid) THEN
     RETURN jsonb_build_object('ok',false,'reason','A product in this order no longer exists in the catalogue. Map it to the correct current product before recording the sale.');
   END IF;
 END LOOP;

 FOR item IN SELECT value FROM jsonb_array_elements(coalesce(o.items,'[]'::jsonb))
 LOOP
   IF lower(coalesce(item->>'name','')) LIKE 'delivery fee%' THEN CONTINUE; END IF;
   pid:=nullif(trim(coalesce(item->>'product_id','')),'');
   q:=coalesce((item->>'qty')::integer,0);
   SELECT * INTO p FROM public.products WHERE id=pid FOR UPDATE;
   INSERT INTO public.sales(order_ref,product_id,product_code,product_name,qty,unit_price,line_total)
   VALUES(o.ref,p.id,coalesce(nullif(item->>'product_code',''),p.product_code),p.name,q,coalesce((item->>'price')::numeric,p.price),coalesce((item->>'total')::numeric,p.price*q))
   ON CONFLICT(order_ref,product_id) DO NOTHING;
   IF FOUND THEN UPDATE public.products SET stock=greatest(0,stock-q) WHERE id=p.id; n:=n+1; END IF;
 END LOOP;

 SELECT count(*) INTO sale_count FROM public.sales WHERE order_ref=o.ref;
 IF sale_count=0 THEN
   RETURN jsonb_build_object('ok',false,'reason','No product sale lines were recorded. Check the product IDs and order items.');
 END IF;
 UPDATE public.orders SET sales_recorded=true WHERE ref=o.ref;
 RETURN jsonb_build_object('ok',true,'lines_recorded',n,'sale_lines',sale_count);
END
$function$;
