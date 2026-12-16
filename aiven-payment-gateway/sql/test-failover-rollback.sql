BEGIN;

-- Use a synthetic token only inside this transaction; ROLLBACK restores the
-- real worker-token digest and removes the synthetic order/payment records.
UPDATE private.mpesa_worker_auth
SET token_sha256=encode(public.digest(convert_to('synthetic-test-token','UTF8'),'sha256'),'hex')
WHERE singleton=true;

DO $test$
DECLARE
  v_product public.products%rowtype;
  v_ref text := 'STM-AVN-TEST-' || substr(md5(random()::text),1,8);
  v_checkout text := 'ws_CO_AVNTEST' || substr(md5(random()::text),1,10);
  v_receipt text := 'TST' || upper(substr(md5(random()::text),1,10));
  v_amount integer;
  v_order jsonb;
  v_auth jsonb;
  v_start jsonb;
  v_callback jsonb;
  v_paid boolean;
BEGIN
  SELECT * INTO v_product
  FROM public.products
  WHERE active=true AND stock>0 AND price>0
  ORDER BY updated_at DESC
  LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'No active in-stock product is available for rollback test'; END IF;

  v_amount := round(v_product.price)::integer;
  v_order := public.create_guest_order(
    v_ref,'Stermont Failover Test','0712345678',NULL,'pickup',NULL,NULL,
    'Synthetic rollback-only database failover test',
    jsonb_build_array(jsonb_build_object('product_id',v_product.id,'qty',1)),
    'STK_PENDING',v_amount,NULL
  );
  IF coalesce((v_order->>'ok')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Aiven guest order RPC failed: %',v_order->>'reason';
  END IF;

  v_auth := public.mpesa_worker_authorize('synthetic-test-token',v_ref,'0712345678',v_amount);
  IF coalesce((v_auth->>'ok')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Aiven M-Pesa authorization RPC failed: %',v_auth->>'reason';
  END IF;

  v_start := public.mpesa_stk_record_start(
    'synthetic-test-token',v_ref,'0712345678',v_amount,v_checkout,'merchant_synthetic'
  );
  IF coalesce((v_start->>'ok')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Aiven STK start RPC failed: %',v_start->>'reason';
  END IF;

  v_callback := public.mpesa_stk_callback_worker(
    'synthetic-test-token',v_checkout,0,'Synthetic test callback',v_receipt,v_amount,
    jsonb_build_object('synthetic',true,'no_daraja_request',true)
  );
  IF coalesce((v_callback->>'ok')::boolean,false) IS NOT TRUE
     OR coalesce((v_callback->>'paid')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Aiven callback RPC failed: %',v_callback->>'reason';
  END IF;

  SELECT pay_verified INTO v_paid FROM public.orders WHERE ref=v_ref;
  IF v_paid IS NOT TRUE THEN RAISE EXCEPTION 'Synthetic callback did not mark the test order paid'; END IF;
  RAISE NOTICE 'PASS: synthetic order, STK start, callback and paid-state verification succeeded; transaction will roll back.';
END
$test$;

ROLLBACK;
