-- Parent-product variant storage for the Stermont catalogue.
-- Applied to Neon project restless-shape-79120240 / database stermmont on 2026-12-11.
CREATE TABLE IF NOT EXISTS public.product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id text NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sku text NOT NULL,
  pack_size text NOT NULL,
  price numeric(12,2) NOT NULL CHECK (price >= 0),
  cost numeric(12,2),
  stock_qty integer NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  image_url text,
  sort_order integer NOT NULL DEFAULT 0,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_variants_product_sku_key UNIQUE (product_id, sku)
);
CREATE INDEX IF NOT EXISTS product_variants_product_sort_idx
  ON public.product_variants (product_id, sort_order, id);
CREATE UNIQUE INDEX IF NOT EXISTS product_variants_one_default_idx
  ON public.product_variants (product_id) WHERE is_default;
