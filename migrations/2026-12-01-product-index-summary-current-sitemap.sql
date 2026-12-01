-- Keep the cumulative product-index summary scoped to the exact current product sitemap.
-- neon-automation-sync.mjs refreshes this membership snapshot from sitemap-products.xml before reading totals.
CREATE TABLE IF NOT EXISTS public.google_product_sitemap_urls (
  url text PRIMARY KEY,
  slug text NOT NULL,
  lastmod date,
  synced_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE VIEW public.product_index_summary AS
SELECT
  count(*) FILTER (WHERE i.verdict = 'PASS') AS products_indexed,
  count(*) FILTER (WHERE i.verdict = 'FAIL') AS products_not_indexed,
  count(*) FILTER (WHERE i.verdict IS NULL OR i.verdict NOT IN ('PASS', 'FAIL')) AS products_awaiting_recheck,
  count(*)::integer AS products_in_sitemap,
  max(i.inspected_at) FILTER (WHERE i.verdict IN ('PASS', 'FAIL')) AS last_checked
FROM public.google_product_sitemap_urls s
LEFT JOIN public.google_index_inspections i ON i.url = s.url;
