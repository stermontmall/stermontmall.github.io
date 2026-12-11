-- Homepage flagship product ranking for Stermont Arcade.
-- Safe additive migration: preserves all product data and defaults ordinary products to zero priority.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS priority_score integer NOT NULL DEFAULT 0;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_priority_score_range' AND conrelid = 'public.products'::regclass) THEN
    ALTER TABLE public.products ADD CONSTRAINT products_priority_score_range CHECK (priority_score BETWEEN 0 AND 100) NOT VALID;
  END IF;
END $$;
ALTER TABLE public.products VALIDATE CONSTRAINT products_priority_score_range;

-- Explicit owner-requested Kenya flagship ranking. Pack-specific rows are selected by exact slug.
UPDATE public.products
SET priority_score = GREATEST(priority_score, CASE slug
  WHEN 'bedlam-200sl-insecticide-100ml' THEN 100
  WHEN 'fendona-60sc-insecticide-1-litre' THEN 95
  WHEN 'kungunil-200sl-insecticide-1l' THEN 90
  WHEN 'navigator-100-sc-insecticide-1-litre' THEN 85
  WHEN 'promax-20ec-insecticide-1-litre' THEN 80
  WHEN 'k-othrine-wg-250-insecticide-20-g' THEN 75
  WHEN 'bipronex-cockroach-gel-bait-5g' THEN 70
  WHEN 'baraki-pellets-10g' THEN 65
  WHEN 'storm-wax-block-bait-rodenticide-3kg' THEN 60
  WHEN 'termitop-450ec-termiticide-1l' THEN 55
  WHEN 'termitop-450ec-500ml' THEN 54
  WHEN 'termitop-450ec-100ml' THEN 53
  WHEN 'premise-200sc-termiticide-1l' THEN 50
  WHEN 'premise-200sc-termiticide-50ml' THEN 49
  WHEN 'navigator-100sc-insecticide-1l' THEN 45
  WHEN 'fendona-60-sc-insecticide-250ml' THEN 40
  WHEN 'bedlam-200sl-15ml' THEN 35
  WHEN 'bedlam-200sl-insecticide-50ml' THEN 30
  WHEN 'bedlam-200sl-insecticide-1l' THEN 33
  WHEN 'kungunil-200sl-insecticide-100ml' THEN 25
  WHEN 'promax-20ec-insecticide-100ml' THEN 20
  WHEN 'promax-20ec-insecticide-250ml' THEN 15
  WHEN 'storm-rodenticide-wax-block-bait-3kg' THEN 10
  WHEN 'ridomil-gold-mz-68wg-fungicide-1kg' THEN 5
  ELSE 0 END),
    featured = CASE WHEN slug IN ('bedlam-200sl-insecticide-100ml','fendona-60sc-insecticide-1-litre','kungunil-200sl-insecticide-1l','navigator-100-sc-insecticide-1-litre','promax-20ec-insecticide-1-litre','k-othrine-wg-250-insecticide-20-g','bipronex-cockroach-gel-bait-5g','baraki-pellets-10g','storm-wax-block-bait-rodenticide-3kg','termitop-450ec-termiticide-1l','termitop-450ec-500ml','termitop-450ec-100ml','premise-200sc-termiticide-1l','premise-200sc-termiticide-50ml','navigator-100sc-insecticide-1l','fendona-60-sc-insecticide-250ml','bedlam-200sl-15ml','bedlam-200sl-insecticide-50ml','bedlam-200sl-insecticide-1l','kungunil-200sl-insecticide-100ml','promax-20ec-insecticide-100ml','promax-20ec-insecticide-250ml','storm-rodenticide-wax-block-bait-3kg','ridomil-gold-mz-68wg-fungicide-1kg') THEN true ELSE featured END
WHERE active = true;

-- Expose only aggregate product sales counts to the public catalogue build (no customer/order fields).
GRANT SELECT ON public.product_stats TO anonymous;

-- Boost from recorded product sales (if present); keep the score capped at 100.
-- The current product_stats table is retained as the sales source; absent rows count as zero.
UPDATE public.products p
SET priority_score = LEAST(100, GREATEST(p.priority_score, COALESCE(ps.sold, 0)::integer))
FROM public.product_stats ps
WHERE ps.product_id = p.id AND p.active = true AND COALESCE(ps.sold, 0) > p.priority_score;
