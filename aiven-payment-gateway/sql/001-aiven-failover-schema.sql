-- Stermont Supabase -> Aiven failover schema.
-- Additive only: preserves all existing products, orders, payment records and history.
BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS synced_to_neon_at timestamptz,
  ADD COLUMN IF NOT EXISTS neon_sync_error text,
  ADD COLUMN IF NOT EXISTS failover_edit_pending boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS failover_edited_at timestamptz;

ALTER TABLE public.order_events
  ADD COLUMN IF NOT EXISTS failover_pending boolean NOT NULL DEFAULT false;

ALTER TABLE public.admin_audit_log
  ADD COLUMN IF NOT EXISTS failover_pending boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS source_event_id bigint;

-- Match the Supabase source: system-generated audit rows may have no actor email.
-- Preserve NULL rather than inventing an identity during one-way replication.
ALTER TABLE public.admin_audit_log
  ALTER COLUMN actor_email DROP NOT NULL;

CREATE TABLE IF NOT EXISTS public.mpesa_stk_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_ref text NOT NULL REFERENCES public.orders(ref) ON UPDATE CASCADE ON DELETE RESTRICT,
  merchant_request_id text,
  checkout_request_id text NOT NULL UNIQUE,
  phone text NOT NULL,
  amount integer NOT NULL CHECK (amount > 0),
  status text NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING','SUCCESS','FAILED','CANCELLED','TIMEOUT')),
  result_code integer,
  result_desc text,
  mpesa_receipt_number text UNIQUE,
  raw_callback jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS mpesa_stk_requests_order_ref_idx
  ON public.mpesa_stk_requests(order_ref, created_at DESC);

CREATE TABLE IF NOT EXISTS public.failover_outbox (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  pushed_at timestamptz,
  error text
);

CREATE TABLE IF NOT EXISTS public.sync_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  job text NOT NULL,
  ok boolean NOT NULL,
  detail text
);

CREATE TABLE IF NOT EXISTS public.aiven_failover_outbox (
  id bigserial PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('orders','mpesa_stk_requests')),
  row_key text NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  reconciled_at timestamptz,
  last_error text
);
CREATE INDEX IF NOT EXISTS aiven_failover_outbox_pending_idx
  ON public.aiven_failover_outbox(id) WHERE reconciled_at IS NULL;

CREATE TABLE IF NOT EXISTS public.aiven_sync_state (
  table_name text PRIMARY KEY,
  watermark timestamptz,
  last_synced_at timestamptz,
  last_error text
);

-- Mirror the one-way SHA-256 token verifier used by the live Supabase M-Pesa RPCs.
-- The token itself remains only in the existing mpesa-till Worker secret.
CREATE SCHEMA IF NOT EXISTS private;
CREATE TABLE IF NOT EXISTS private.mpesa_worker_auth (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  token_sha256 text NOT NULL CHECK (length(token_sha256)=64),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON TABLE private.mpesa_worker_auth FROM PUBLIC;

CREATE OR REPLACE FUNCTION private.mpesa_worker_token_valid(p_token text)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER
SET search_path TO 'pg_catalog','public'
AS $function$
  SELECT p_token IS NOT NULL AND EXISTS (
    SELECT 1 FROM private.mpesa_worker_auth a
    WHERE a.singleton=true
      AND a.token_sha256=encode(public.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
  );
$function$;
REVOKE ALL ON FUNCTION private.mpesa_worker_token_valid(text) FROM PUBLIC;

-- Replace the old index which incorrectly made every unverified STK_PENDING
-- order share one globally unique payment code.
DROP INDEX IF EXISTS public.orders_pay_code_unique_idx;
CREATE UNIQUE INDEX IF NOT EXISTS orders_pay_code_verified_unique_idx
  ON public.orders (upper(btrim(pay_code)))
  WHERE pay_code IS NOT NULL AND btrim(pay_code) <> '' AND pay_verified = true;
CREATE INDEX IF NOT EXISTS orders_unsynced_idx
  ON public.orders(created_at) WHERE synced_to_neon_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS order_events_mirror_unique
  ON public.order_events(order_ref, stage, created_at);
CREATE INDEX IF NOT EXISTS order_events_order_id_idx ON public.order_events(order_id);
CREATE INDEX IF NOT EXISTS products_category_active_idx ON public.products(category_id, active);
CREATE INDEX IF NOT EXISTS categories_parent_active_idx ON public.categories(parent_id, active);

-- Preserve the existing GENERATED ALWAYS identity definition. The identity
-- sequence already exists; only advance it beyond mirrored historical IDs.
SELECT setval(
  pg_get_serial_sequence('public.order_events','id'),
  COALESCE((SELECT max(id) FROM public.order_events), 0) + 1,
  false
);

CREATE OR REPLACE FUNCTION public.create_guest_order(
  p_ref text, p_customer_name text, p_phone text, p_email text, p_method text,
  p_county text, p_address text, p_notes text, p_items jsonb, p_pay_code text,
  p_pay_amount numeric, p_voucher_code text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog','public'
AS $function$
DECLARE
  item jsonb;
  product_row public.products%rowtype;
  safe_items jsonb := '[]'::jsonb;
  qty integer;
  product_id text;
  line_total integer;
  item_total integer := 0;
  delivery_fee integer := 0;
  final_total integer;
  phone_digits text;
  pay_code_clean text;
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
  IF (p_address IS NOT NULL AND char_length(p_address)>200)
     OR (p_county IS NOT NULL AND char_length(p_county)>60)
     OR (p_notes IS NOT NULL AND char_length(p_notes)>500) THEN
    RETURN jsonb_build_object('ok',false,'reason','One of the order details is too long.');
  END IF;
  pay_code_clean := upper(regexp_replace(trim(coalesce(p_pay_code,'')),'\s+','','g'));
  IF (pay_code_clean <> 'STK_PENDING' AND (char_length(pay_code_clean)<4 OR char_length(pay_code_clean)>120))
     OR coalesce(p_pay_amount,0)<=0 THEN
    RETURN jsonb_build_object('ok',false,'reason','Enter your payment reference and the amount paid.');
  END IF;
  IF pay_code_clean <> 'STK_PENDING' AND EXISTS (
    SELECT 1 FROM public.orders o WHERE upper(o.pay_code)=pay_code_clean AND o.pay_verified=true
  ) THEN
    RETURN jsonb_build_object('ok',false,'reason','This payment code has already been used on another order. Check your M-Pesa SMS or receipt.');
  END IF;
  IF EXISTS (SELECT 1 FROM public.orders o WHERE upper(o.ref)=upper(trim(p_ref))) THEN
    RETURN jsonb_build_object('ok',false,'reason','That order reference already exists. Please try again.');
  END IF;
  IF nullif(trim(coalesce(p_voucher_code,'')),'') IS NOT NULL THEN
    RETURN jsonb_build_object('ok',false,'reason','Vouchers are temporarily unavailable. Please place the order without a voucher code.');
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
    SELECT * INTO product_row FROM public.products p
      WHERE p.id=product_id AND p.active=true AND p.stock>0 LIMIT 1;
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
    SELECT df.fee INTO delivery_fee FROM public.delivery_fees df
      WHERE df.county=trim(coalesce(p_county,'')) AND df.active;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok',false,'reason','We could not find a delivery fee for that county. Please choose your county again.');
    END IF;
    IF delivery_fee>0 THEN
      safe_items := safe_items || jsonb_build_array(jsonb_build_object(
        'name','Delivery fee ('||trim(p_county)||')','qty',1,'price',delivery_fee,'total',delivery_fee
      ));
    END IF;
  END IF;
  final_total := greatest(0,item_total+delivery_fee);
  INSERT INTO public.orders(
    ref,user_id,customer_name,phone,email,method,county,address,notes,items,subtotal,
    status,stage,pay_code,pay_amount,pay_verified,voucher_code,discount
  ) VALUES (
    trim(p_ref),null,trim(p_customer_name),'+254'||phone_digits,
    nullif(lower(trim(coalesce(p_email,''))),''),p_method,
    nullif(trim(coalesce(p_county,'')),''),nullif(trim(coalesce(p_address,'')), ''),
    nullif(trim(coalesce(p_notes,'')),''),safe_items,final_total,'pending','pending',
    nullif(pay_code_clean,'STK_PENDING'),p_pay_amount,false,null,0
  );
  RETURN jsonb_build_object('ok',true,'ref',trim(p_ref),'subtotal',final_total,'items',safe_items);
EXCEPTION WHEN unique_violation THEN
  RETURN jsonb_build_object('ok',false,'reason','This payment code or order reference has already been used. Please check and try again.');
END
$function$;

CREATE OR REPLACE FUNCTION public.mpesa_worker_authorize(
  p_token text, p_order_ref text, p_phone text, p_amount integer
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog','public'
AS $function$
DECLARE v_order record; v_phone text;
BEGIN
  -- This RPC is reachable only through the private Cloudflare service binding.
  -- The caller still supplies the same worker token argument as Supabase.
  IF NOT private.mpesa_worker_token_valid(p_token) THEN
    RAISE EXCEPTION 'Unauthorized' USING errcode='42501';
  END IF;
  v_phone := right(regexp_replace(coalesce(p_phone,''),'[^0-9]','','g'),9);
  SELECT o.ref,o.phone,o.subtotal,o.status,o.pay_verified INTO v_order
    FROM public.orders o WHERE upper(o.ref)=upper(trim(p_order_ref)) LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok',false,'reason','Order not found in active Stermont database.');
  END IF;
  IF v_phone !~ '^[17][0-9]{8}$'
     OR right(regexp_replace(v_order.phone,'[^0-9]','','g'),9) <> v_phone THEN
    RETURN jsonb_build_object('ok',false,'reason','Payment phone does not match the order phone.');
  END IF;
  IF p_amount IS NULL OR p_amount <> v_order.subtotal THEN
    RETURN jsonb_build_object('ok',false,'reason','Payment amount does not match the order total.');
  END IF;
  IF coalesce(v_order.pay_verified,false) OR v_order.status IN ('paid','declined','cancelled') THEN
    RETURN jsonb_build_object('ok',false,'reason','This order is already paid or no longer payable.');
  END IF;
  RETURN jsonb_build_object('ok',true,'ref',v_order.ref,'amount',v_order.subtotal);
END
$function$;

CREATE OR REPLACE FUNCTION public.mpesa_stk_record_start(
  p_token text,p_order_ref text,p_phone text,p_amount integer,
  p_checkout_request_id text,p_merchant_request_id text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog','public'
AS $function$
DECLARE v_auth jsonb; v_existing public.mpesa_stk_requests%rowtype;
BEGIN
  v_auth := public.mpesa_worker_authorize(p_token,p_order_ref,p_phone,p_amount);
  IF coalesce((v_auth->>'ok')::boolean,false) IS NOT TRUE THEN RETURN v_auth; END IF;
  IF coalesce(p_checkout_request_id,'')='' THEN
    RETURN jsonb_build_object('ok',false,'reason','Missing Safaricom checkout reference');
  END IF;
  INSERT INTO public.mpesa_stk_requests(
    order_ref,phone,amount,checkout_request_id,merchant_request_id,status
  ) VALUES (
    trim(p_order_ref),'254'||right(regexp_replace(p_phone,'[^0-9]','','g'),9),
    p_amount,p_checkout_request_id,p_merchant_request_id,'PENDING'
  ) ON CONFLICT (checkout_request_id) DO NOTHING;
  SELECT * INTO v_existing FROM public.mpesa_stk_requests
    WHERE checkout_request_id=p_checkout_request_id;
  IF v_existing.order_ref<>trim(p_order_ref)
     OR v_existing.phone<>'254'||right(regexp_replace(p_phone,'[^0-9]','','g'),9)
     OR v_existing.amount<>p_amount THEN
    RETURN jsonb_build_object('ok',false,'reason','Checkout reference is already linked to another payment.');
  END IF;
  RETURN jsonb_build_object('ok',true,'checkout_request_id',p_checkout_request_id,'idempotent',true);
END
$function$;

CREATE OR REPLACE FUNCTION public.process_mpesa_stk_callback(
  p_checkout_request_id text,p_result_code integer,p_result_desc text,
  p_receipt text DEFAULT NULL,p_paid_amount numeric DEFAULT NULL,p_raw_callback jsonb DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog','public'
AS $function$
DECLARE
  v_req public.mpesa_stk_requests%rowtype;
  v_receipt text := upper(btrim(coalesce(p_receipt,'')));
  v_status text;
BEGIN
  SELECT * INTO v_req FROM public.mpesa_stk_requests
   WHERE checkout_request_id=p_checkout_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok',false,'reason','Unknown CheckoutRequestID');
  END IF;
  IF v_req.status='SUCCESS' THEN
    RETURN jsonb_build_object('ok',true,'idempotent',true,'paid',true,'status','SUCCESS');
  END IF;
  IF p_result_code IS DISTINCT FROM 0 THEN
    IF v_req.status IN ('FAILED','CANCELLED','TIMEOUT') THEN
      RETURN jsonb_build_object('ok',true,'idempotent',true,'status',v_req.status);
    END IF;
    v_status := CASE p_result_code WHEN 1032 THEN 'CANCELLED' WHEN 1037 THEN 'TIMEOUT' ELSE 'FAILED' END;
    UPDATE public.mpesa_stk_requests SET status=v_status,result_code=p_result_code,
      result_desc=left(coalesce(p_result_desc,''),500),raw_callback=p_raw_callback,updated_at=now()
      WHERE id=v_req.id;
    RETURN jsonb_build_object('ok',true,'paid',false,'status',v_status);
  END IF;
  IF v_receipt='' OR p_paid_amount IS NULL OR p_paid_amount<v_req.amount THEN
    UPDATE public.mpesa_stk_requests SET status='FAILED',result_code=p_result_code,
      result_desc='Receipt missing or paid amount below expected order amount.',
      raw_callback=p_raw_callback,updated_at=now() WHERE id=v_req.id;
    RETURN jsonb_build_object('ok',false,'reason','Receipt or amount validation failed');
  END IF;
  IF EXISTS (SELECT 1 FROM public.orders o WHERE o.pay_verified AND upper(btrim(o.pay_code))=v_receipt)
     OR EXISTS (SELECT 1 FROM public.mpesa_stk_requests r WHERE r.id<>v_req.id
       AND upper(btrim(coalesce(r.mpesa_receipt_number,'')))=v_receipt) THEN
    UPDATE public.mpesa_stk_requests SET status='FAILED',result_code=p_result_code,
      result_desc='Duplicate M-Pesa receipt.',raw_callback=p_raw_callback,updated_at=now()
      WHERE id=v_req.id;
    RETURN jsonb_build_object('ok',false,'reason','Duplicate receipt');
  END IF;
  UPDATE public.orders SET status='paid',pay_code=v_receipt,pay_amount=p_paid_amount,
    pay_verified=true,updated_at=now()
    WHERE ref=v_req.order_ref AND pay_verified=false AND subtotal<=p_paid_amount;
  IF NOT FOUND THEN
    UPDATE public.mpesa_stk_requests SET status='FAILED',result_code=p_result_code,
      result_desc='Order missing, already paid, or amount validation failed.',
      raw_callback=p_raw_callback,updated_at=now() WHERE id=v_req.id;
    RETURN jsonb_build_object('ok',false,'reason','Order validation failed');
  END IF;
  UPDATE public.mpesa_stk_requests SET status='SUCCESS',result_code=0,
    result_desc=left(coalesce(p_result_desc,''),500),mpesa_receipt_number=v_receipt,
    raw_callback=p_raw_callback,updated_at=now() WHERE id=v_req.id;
  RETURN jsonb_build_object('ok',true,'paid',true,'status','SUCCESS','receipt',v_receipt);
END
$function$;

CREATE OR REPLACE FUNCTION public.mpesa_stk_callback_worker(
  p_token text,p_checkout_request_id text,p_result_code integer,p_result_desc text,
  p_receipt text,p_paid_amount numeric,p_raw_callback jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog','public'
AS $function$
BEGIN
  IF NOT private.mpesa_worker_token_valid(p_token) THEN
    RAISE EXCEPTION 'Unauthorized' USING errcode='42501';
  END IF;
  RETURN public.process_mpesa_stk_callback(
    p_checkout_request_id,p_result_code,p_result_desc,p_receipt,p_paid_amount,p_raw_callback
  );
END
$function$;

CREATE OR REPLACE FUNCTION public.mpesa_stk_status_worker(
  p_token text,p_order_ref text,p_checkout_request_id text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog','public'
AS $function$
DECLARE v_req record; v_order record;
BEGIN
  IF NOT private.mpesa_worker_token_valid(p_token) THEN
    RAISE EXCEPTION 'Unauthorized' USING errcode='42501';
  END IF;
  SELECT r.checkout_request_id,r.order_ref,r.status,r.result_code,r.result_desc,
         r.mpesa_receipt_number,r.amount
    INTO v_req FROM public.mpesa_stk_requests r
   WHERE r.checkout_request_id=p_checkout_request_id
     AND upper(r.order_ref)=upper(p_order_ref);
  IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'status','UNKNOWN'); END IF;
  SELECT o.status,o.pay_verified,o.pay_code,o.pay_amount
    INTO v_order FROM public.orders o WHERE upper(o.ref)=upper(v_req.order_ref);
  RETURN jsonb_build_object(
    'ok',true,'order_ref',v_req.order_ref,'status',v_req.status,
    'result_code',v_req.result_code,'result_desc',v_req.result_desc,
    'receipt',v_req.mpesa_receipt_number,'amount',v_req.amount,
    'order_status',v_order.status,'pay_verified',v_order.pay_verified,
    'pay_code',v_order.pay_code,'pay_amount',v_order.pay_amount
  );
END
$function$;

REVOKE ALL ON FUNCTION public.create_guest_order(text,text,text,text,text,text,text,text,jsonb,text,numeric,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.process_mpesa_stk_callback(text,integer,text,text,numeric,jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mpesa_stk_callback_worker(text,text,integer,text,text,numeric,jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mpesa_stk_record_start(text,text,text,integer,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mpesa_stk_status_worker(text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mpesa_worker_authorize(text,text,text,integer) FROM PUBLIC;


-- Keep inactive historical/audit rows out of the active catalogue duplicate
-- check. Preserve the existing Version 8 normalization and explicit variant
-- escape hatch. This runs before INSERT conflict handling, so it must also
-- permit an idempotent insert/upsert of an already-existing row.
CREATE OR REPLACE FUNCTION public.products_near_duplicate_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  dup text;
BEGIN
  -- INSERT ... ON CONFLICT invokes BEFORE INSERT even for an existing ID.
  -- Let that idempotent upsert proceed; only genuinely new IDs are duplicates.
  IF EXISTS (SELECT 1 FROM public.products x WHERE x.id = NEW.id) THEN
    RETURN NEW;
  END IF;

  IF coalesce(NEW.attributes->>'slug_variant_ok','') = 'true' THEN
    RETURN NEW;
  END IF;

  -- Inactive rows are retained as audit/history and must sync without being
  -- blocked by the active-catalogue duplicate rule.
  IF NEW.active IS NOT TRUE THEN
    RETURN NEW;
  END IF;

  SELECT x.slug
    INTO dup
    FROM public.products x
   WHERE x.id <> NEW.id
     AND x.active IS TRUE
     AND (
       -- Exact/normalized slug collisions are always duplicates, including
       -- within a variant group. Different pack labels never share a URL.
       public.slug_norm_key(x.slug) = public.slug_norm_key(NEW.slug)
       OR (
         public.name_norm_key(NEW.name) <> ''
         AND public.name_norm_key(x.name) = public.name_norm_key(NEW.name)
         -- A single Version 8 product may have several pack-size rows.
         -- Permit the same normalized product name only when both rows are
         -- in the same explicit variant group and have different labels.
         AND NOT (
           coalesce(NEW.variant_group,'') <> ''
           AND x.variant_group = NEW.variant_group
           AND coalesce(NEW.variant_label,'') <> ''
           AND coalesce(x.variant_label,'') <> ''
           AND x.variant_label <> NEW.variant_label
         )
       )
     )
   LIMIT 1;

  IF dup IS NOT NULL THEN
    RAISE EXCEPTION
      'Near-duplicate of existing product slug "%". Skip it (Version 8: never create the same product or pack size twice). If it is genuinely a different product, set attributes.slug_variant_ok=true and attributes.slug_variant_reason.',
      dup;
  END IF;

  RETURN NEW;
END
$function$;


-- Trusted replication preserves source product values without weakening normal
-- product creation rules. The active-image and near-duplicate guards stay live.
CREATE OR REPLACE FUNCTION public.products_posting_rules()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT'
     AND current_setting('application_name', true) IS DISTINCT FROM 'stermont-supabase-replication' THEN
    IF coalesce(NEW.name, '') ILIKE '%syngenta%' THEN
      RAISE EXCEPTION 'Syngenta products are excluded from automatic pricing unless the owner explicitly instructs otherwise';
    END IF;
    IF NEW.cost IS NULL OR NEW.cost <= 0 THEN
      RAISE EXCEPTION 'A verified positive KES baseline cost is required for every new product';
    END IF;
    NEW.cost := round(NEW.cost, 2);
    NEW.price := public.price_4tier(NEW.cost);
    NEW.stock := 1000;
    NEW.low_at := 20;
    NEW.featured := false;
    NEW.active := false;
  END IF;
  IF NEW.active IS TRUE AND coalesce(cardinality(NEW.images), 0) = 0 THEN
    RAISE EXCEPTION 'A product must have at least one verified photo in images before it can be published or remain active.';
  END IF;
  RETURN NEW;
END
$function$;

CREATE OR REPLACE FUNCTION public.products_round_prices()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE b numeric;
BEGIN
  IF current_setting('application_name', true) = 'stermont-supabase-replication' THEN
    RETURN NEW;
  END IF;
  IF NEW.price IS NOT NULL THEN
    IF TG_OP = 'INSERT' THEN
      NEW.price := round(NEW.price / 50) * 50;
    ELSE
      b := floor(NEW.price / 100) * 100;
      NEW.price := (SELECT min(b + o) FROM unnest(array[0,50,99,100]) o WHERE b + o >= NEW.price);
    END IF;
  END IF;
  IF NEW.old_price IS NOT NULL THEN
    IF TG_OP = 'INSERT' THEN
      NEW.old_price := round(NEW.old_price / 50) * 50;
      IF NEW.price IS NOT NULL AND NEW.old_price <= NEW.price THEN NEW.old_price := NULL; END IF;
    ELSE
      b := floor(NEW.old_price / 100) * 100;
      NEW.old_price := (SELECT min(b + o) FROM unnest(array[0,50,99,100]) o WHERE b + o >= NEW.old_price);
      IF NEW.price IS NOT NULL AND NEW.old_price <= NEW.price THEN
        b := floor((NEW.price + 1) / 100) * 100;
        NEW.old_price := (SELECT min(b + o) FROM unnest(array[0,50,99,100]) o WHERE b + o >= NEW.price + 1);
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END
$function$;

COMMIT;
