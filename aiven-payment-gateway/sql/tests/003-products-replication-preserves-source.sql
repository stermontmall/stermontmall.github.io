BEGIN;
SELECT set_config('application_name','stermont-ordinary-product-test',true);
DO $ordinary$
DECLARE rejected boolean := false;
BEGIN
  BEGIN
    INSERT INTO public.products
    SELECT (jsonb_populate_record(NULL::public.products,
      to_jsonb(p) || jsonb_build_object(
        'id',gen_random_uuid(),'product_code','SYNC-GUARD-ORDINARY-TEST',
        'name','Sync guard ordinary test product','slug','sync-guard-ordinary-test-product',
        'cost',NULL,'price',1234,'stock',7,'active',false))).*
    FROM public.products p WHERE p.id='7bb2b1ff-72ac-41c9-9a8a-fdeac93d3586';
    RAISE EXCEPTION 'Regression failed: ordinary zero-cost insert was accepted';
  EXCEPTION WHEN OTHERS THEN
    IF position('A verified positive KES baseline cost' IN SQLERRM)>0 THEN rejected:=true;
    ELSE RAISE; END IF;
  END;
  IF NOT rejected THEN RAISE EXCEPTION 'Ordinary product cost guard did not reject insert'; END IF;
END
$ordinary$;
SELECT set_config('application_name','stermont-supabase-replication',true);
DO $replication$
DECLARE inserted public.products%rowtype;
BEGIN
  INSERT INTO public.products
  SELECT (jsonb_populate_record(NULL::public.products,
    to_jsonb(p) || jsonb_build_object(
      'id',gen_random_uuid(),'product_code','SYNC-GUARD-REPLICATION-TEST',
      'name','Sync guard replication test product','slug','sync-guard-replication-test-product',
      'cost',NULL,'price',1234,'old_price',1400,'stock',7,'low_at',3,
      'featured',true,'active',false,'created_at',now(),'updated_at',now()))).*
  FROM public.products p WHERE p.id='7bb2b1ff-72ac-41c9-9a8a-fdeac93d3586'
  RETURNING * INTO inserted;
  IF inserted.cost IS NOT NULL OR inserted.price<>1234 OR inserted.old_price<>1400
     OR inserted.stock<>7 OR inserted.low_at<>3 OR inserted.featured IS NOT TRUE
     OR inserted.active IS NOT FALSE THEN
    RAISE EXCEPTION 'Replication did not preserve source product fields';
  END IF;
END
$replication$;
ROLLBACK;
