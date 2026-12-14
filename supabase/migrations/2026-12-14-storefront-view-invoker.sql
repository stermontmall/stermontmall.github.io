-- Restrict browser access to storefront-safe product columns and make the view
-- obey caller permissions/RLS. The active-products policy remains the row filter.
DROP VIEW IF EXISTS public.storefront_products;
CREATE VIEW public.storefront_products
WITH (security_barrier = true, security_invoker = true)
AS
SELECT id, slug, name, category_id, price, old_price, stock, featured,
       images, unit, variant_group, variant_label, description
FROM public.products
WHERE active = true;

REVOKE ALL ON TABLE public.products FROM anon, authenticated;
GRANT SELECT (id, slug, name, category_id, price, old_price, stock, featured,
              images, unit, variant_group, variant_label, description, active)
ON TABLE public.products TO anon, authenticated;

REVOKE ALL ON TABLE public.storefront_products FROM anon, authenticated;
GRANT SELECT ON TABLE public.storefront_products TO anon, authenticated;
