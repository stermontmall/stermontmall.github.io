-- Rollback-only integration regression for the active-product duplicate guard.
-- The two real TSP records are used as inputs but are never changed or deleted.
BEGIN;

-- INSERT ... ON CONFLICT still fires BEFORE INSERT triggers. Both existing rows
-- must therefore pass the guard during an idempotent sync/upsert.
INSERT INTO public.products
SELECT * FROM public.products
 WHERE id = '7bb2b1ff-72ac-41c9-9a8a-fdeac93d3586'
ON CONFLICT (id) DO UPDATE
   SET updated_at = EXCLUDED.updated_at;

INSERT INTO public.products
SELECT * FROM public.products
 WHERE id = 'e4ef8357-b40b-40a9-b680-7a4b05c3abd9'
ON CONFLICT (id) DO UPDATE
   SET updated_at = EXCLUDED.updated_at;

-- Test the guard in isolation on a disposable LIKE-table. The real
-- products_posting_rules trigger intentionally forces all new rows inactive,
-- so testing active-vs-active on public.products would never reach this guard.
CREATE TEMP TABLE products_guard_probe (LIKE public.products INCLUDING DEFAULTS);
CREATE TRIGGER trg_probe_near_duplicate
BEFORE INSERT ON products_guard_probe
FOR EACH ROW EXECUTE FUNCTION public.products_near_duplicate_guard();

DO $guard_test$
DECLARE
  rejected boolean := false;
BEGIN
  BEGIN
    INSERT INTO products_guard_probe
    SELECT (
      jsonb_populate_record(
        NULL::public.products,
        to_jsonb(p) || jsonb_build_object(
          'id', gen_random_uuid(),
          'product_code', 'GUARD-REGRESSION-DUP',
          'slug', 'guard-regression-unique-slug',
          'active', true,
          'attributes', coalesce(p.attributes, '{}'::jsonb)
            - 'slug_variant_ok' - 'slug_variant_reason'
        )
      )
    ).*
    FROM public.products p
    WHERE p.id = '7bb2b1ff-72ac-41c9-9a8a-fdeac93d3586';

    RAISE EXCEPTION 'Regression failed: active near-duplicate was accepted';
  EXCEPTION WHEN OTHERS THEN
    IF position('Near-duplicate of existing product slug' IN SQLERRM) > 0 THEN
      rejected := true;
    ELSE
      RAISE;
    END IF;
  END;

  IF NOT rejected THEN
    RAISE EXCEPTION 'Regression failed: active near-duplicate was not rejected';
  END IF;
END
$guard_test$;


-- Pack variants in one explicit Version 8 group are distinct sellable sizes,
-- not duplicate products. A repeated label remains a duplicate pack.
DO $variant_group_test$
DECLARE
  base public.products%ROWTYPE;
  rejected boolean := false;
BEGIN
  SELECT * INTO base
    FROM public.products
   WHERE active IS TRUE
     AND coalesce(variant_group,'') <> ''
     AND coalesce(variant_label,'') <> ''
   ORDER BY created_at DESC
   LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Regression setup failed: no active product variant exists';
  END IF;

  -- Same product name and group, but a different pack label: must pass.
  INSERT INTO products_guard_probe
  SELECT (
    jsonb_populate_record(
      NULL::public.products,
      to_jsonb(base) || jsonb_build_object(
        'id', gen_random_uuid(),
        'product_code', 'GUARD-VARIANT-DISTINCT',
        'slug', 'guard-variant-distinct-pack',
        'variant_label', base.variant_label || ' regression pack',
        'active', true,
        'attributes', coalesce(base.attributes, '{}'::jsonb)
          - 'slug_variant_ok' - 'slug_variant_reason'
      )
    )
  ).*;

  -- Same product name, group and pack label with a different slug: must fail.
  BEGIN
    INSERT INTO products_guard_probe
    SELECT (
      jsonb_populate_record(
        NULL::public.products,
        to_jsonb(base) || jsonb_build_object(
          'id', gen_random_uuid(),
          'product_code', 'GUARD-VARIANT-SAME-PACK',
          'slug', 'guard-variant-same-pack',
          'active', true,
          'attributes', coalesce(base.attributes, '{}'::jsonb)
            - 'slug_variant_ok' - 'slug_variant_reason'
        )
      )
    ).*;

    RAISE EXCEPTION 'Regression failed: duplicate pack label was accepted';
  EXCEPTION WHEN OTHERS THEN
    IF position('Near-duplicate of existing product slug' IN SQLERRM) = 0 THEN
      RAISE;
    END IF;
    rejected := true;
  END;

  IF NOT rejected THEN
    RAISE EXCEPTION 'Regression failed: duplicate pack label was not rejected';
  END IF;
END
$variant_group_test$;

ROLLBACK;
