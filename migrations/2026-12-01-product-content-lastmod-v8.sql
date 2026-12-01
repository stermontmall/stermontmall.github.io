-- Version 8 SEO: track product-page content changes independently of inventory housekeeping.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS content_updated_at timestamptz;

-- Preserve the full sitemap timestamp in the Neon inspection-priority snapshot so same-day changes
-- remain newer than inspections performed earlier that day.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'google_product_sitemap_urls'
      AND column_name = 'lastmod'
      AND data_type <> 'timestamp with time zone'
  ) THEN
    EXECUTE 'ALTER TABLE public.google_product_sitemap_urls ALTER COLUMN lastmod TYPE timestamptz USING lastmod::timestamptz';
  END IF;
END;
$$;

-- Existing rows have no trustworthy historical content-change timestamp; use creation time as the conservative baseline.
UPDATE public.products
SET content_updated_at = COALESCE(content_updated_at, created_at, now())
WHERE content_updated_at IS NULL;
ALTER TABLE public.products ALTER COLUMN content_updated_at SET DEFAULT now();
ALTER TABLE public.products ALTER COLUMN content_updated_at SET NOT NULL;

CREATE OR REPLACE FUNCTION public.set_product_content_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.content_updated_at := COALESCE(NEW.content_updated_at, now());
  ELSIF ROW(
    NEW.name, NEW.slug, NEW.description, NEW.price, NEW.old_price, NEW.unit,
    NEW.variant_group, NEW.variant_label, NEW.category_id, NEW.images,
    NEW.product_code, NEW.meta_title, NEW.meta_description, NEW.seo_name,
    NEW.seo_title, NEW.alt_text, NEW.keywords, NEW.gtin, NEW.mpn
  ) IS DISTINCT FROM ROW(
    OLD.name, OLD.slug, OLD.description, OLD.price, OLD.old_price, OLD.unit,
    OLD.variant_group, OLD.variant_label, OLD.category_id, OLD.images,
    OLD.product_code, OLD.meta_title, OLD.meta_description, OLD.seo_name,
    OLD.seo_title, OLD.alt_text, OLD.keywords, OLD.gtin, OLD.mpn
  ) THEN
    NEW.content_updated_at := now();
  ELSE
    NEW.content_updated_at := OLD.content_updated_at;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'products_content_updated_at'
      AND tgrelid = 'public.products'::regclass
      AND NOT tgisinternal
  ) THEN
    EXECUTE 'CREATE TRIGGER products_content_updated_at
      BEFORE INSERT OR UPDATE ON public.products
      FOR EACH ROW EXECUTE FUNCTION public.set_product_content_updated_at()';
  END IF;
END;
$$;

-- Keep the standing Version 8 activation rule unrestricted. These are render/indexing
-- transformations only; they must never add an active=false gate or a manual approval state.
UPDATE public.publishing_rules
SET content = content || E'\n\n15. PERMANENT NON-BLOCKING SEO & RENDERING AUTOMATION (2026-12-01)\n- Publishing remains autonomous: SEO formatting, crawl-link, sitemap and indexing tasks MUST NOT block active = true, introduce approval holds, or add a manual activation step.\n- Before rendering, normalise supported HTML/Markdown, split sections only at explicit heading markers or authored heading lines (never at decimal values such as 1.8 EC or 2.5kg), and omit complete sentences containing the editorial placeholder phrase "not confirmed".\n- Customer-facing product navigation uses https://stermontarcade.co.ke/?product=<slug>. Static HTML crawl links use https://stermontarcade.co.ke/p/<slug>.html.\n- Every active product page receives static links from its category hub and products.html plus at least three related product pages; sibling pack-size pages cross-link to one another.\n- Product sitemap lastmod is sourced from products.content_updated_at, which changes only when product-page content, price, imagery, SEO metadata or variant identity changes; stock-only housekeeping does not move lastmod.\n- After a successful product deploy, update sitemap-products.xml, submit changed /p/ URLs to IndexNow, submit the sitemaps to Google Search Console, and let the Neon inspection prioritiser select sitemap lastmod values newer than the last inspection. Never call the Google Indexing API.' ,
updated_at = now()
WHERE key = 'publish_products'
  AND content NOT LIKE '%15. PERMANENT NON-BLOCKING SEO & RENDERING AUTOMATION%';
