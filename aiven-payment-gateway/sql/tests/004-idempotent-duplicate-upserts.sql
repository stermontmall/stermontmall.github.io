-- Rollback-only regression: idempotent upserts of existing active rows must
-- pass even when two legacy source rows already share a normalized slug.
BEGIN;
INSERT INTO public.products
SELECT * FROM public.products
WHERE id='67f8d169-d611-41c6-b01d-02c0626689ab'
ON CONFLICT (id) DO UPDATE SET updated_at=EXCLUDED.updated_at;

INSERT INTO public.products
SELECT * FROM public.products
WHERE id='6b182b91-9e73-46e6-99e8-cae355c188f0'
ON CONFLICT (id) DO UPDATE SET updated_at=EXCLUDED.updated_at;
ROLLBACK;
