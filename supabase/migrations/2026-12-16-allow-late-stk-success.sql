-- Allow a late successful Daraja callback to recover an STK request previously
-- marked TIMEOUT/FAILED/CANCELLED, while keeping receipt and order checks atomic.
CREATE OR REPLACE FUNCTION public.process_mpesa_stk_callback(
  p_checkout_request_id text,
  p_result_code integer,
  p_result_desc text,
  p_receipt text DEFAULT NULL::text,
  p_paid_amount numeric DEFAULT NULL::numeric,
  p_raw_callback jsonb DEFAULT NULL::jsonb
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_req public.mpesa_stk_requests%rowtype;
  v_receipt text := upper(btrim(coalesce(p_receipt,'')));
  v_status text;
BEGIN
  SELECT * INTO v_req
    FROM public.mpesa_stk_requests
   WHERE checkout_request_id = p_checkout_request_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok',false,'reason','Unknown CheckoutRequestID');
  END IF;

  -- A confirmed request is immutable/idempotent. A prior negative result is
  -- not final: Safaricom can deliver a delayed successful callback afterwards.
  IF v_req.status = 'SUCCESS' THEN
    RETURN jsonb_build_object('ok',true,'idempotent',true,'paid',true,'status','SUCCESS');
  END IF;

  IF p_result_code IS DISTINCT FROM 0 THEN
    IF v_req.status IN ('FAILED','CANCELLED','TIMEOUT') THEN
      RETURN jsonb_build_object('ok',true,'idempotent',true,'status',v_req.status);
    END IF;
    v_status := CASE p_result_code
      WHEN 1032 THEN 'CANCELLED'
      WHEN 1037 THEN 'TIMEOUT'
      ELSE 'FAILED'
    END;
    UPDATE public.mpesa_stk_requests
       SET status=v_status,
           result_code=p_result_code,
           result_desc=left(coalesce(p_result_desc,''),500),
           raw_callback=p_raw_callback,
           updated_at=now()
     WHERE id=v_req.id;
    RETURN jsonb_build_object('ok',true,'paid',false,'status',v_status);
  END IF;

  IF v_receipt = '' OR p_paid_amount IS NULL OR p_paid_amount < v_req.amount THEN
    UPDATE public.mpesa_stk_requests
       SET status='FAILED',result_code=p_result_code,
           result_desc='Receipt missing or paid amount below expected order amount.',
           raw_callback=p_raw_callback,updated_at=now()
     WHERE id=v_req.id;
    RETURN jsonb_build_object('ok',false,'reason','Receipt or amount validation failed');
  END IF;

  -- A receipt may confirm only one order/request.
  IF EXISTS (
       SELECT 1 FROM public.orders o
        WHERE o.pay_verified AND upper(btrim(o.pay_code))=v_receipt
     )
     OR EXISTS (
       SELECT 1 FROM public.mpesa_stk_requests r
        WHERE r.id<>v_req.id
          AND upper(btrim(coalesce(r.mpesa_receipt_number,'')))=v_receipt
     ) THEN
    UPDATE public.mpesa_stk_requests
       SET status='FAILED',result_code=p_result_code,
           result_desc='Duplicate M-Pesa receipt.',
           raw_callback=p_raw_callback,updated_at=now()
     WHERE id=v_req.id;
    RETURN jsonb_build_object('ok',false,'reason','Duplicate receipt');
  END IF;

  UPDATE public.orders
     SET status='paid',pay_code=v_receipt,pay_amount=p_paid_amount,
         pay_verified=true,updated_at=now()
   WHERE ref=v_req.order_ref
     AND pay_verified=false
     AND subtotal <= p_paid_amount;
  IF NOT FOUND THEN
    UPDATE public.mpesa_stk_requests
       SET status='FAILED',result_code=p_result_code,
           result_desc='Order missing, already paid, or amount validation failed.',
           raw_callback=p_raw_callback,updated_at=now()
     WHERE id=v_req.id;
    RETURN jsonb_build_object('ok',false,'reason','Order validation failed');
  END IF;

  UPDATE public.mpesa_stk_requests
     SET status='SUCCESS',result_code=0,
         result_desc=left(coalesce(p_result_desc,''),500),
         mpesa_receipt_number=v_receipt,
         raw_callback=p_raw_callback,updated_at=now()
   WHERE id=v_req.id;
  RETURN jsonb_build_object('ok',true,'paid',true,'status','SUCCESS','receipt',v_receipt);
END;
$function$;
