-- Permit the Neon anonymous API role to read customer reviews that the existing RLS policy marks approved.
-- RLS remains enabled; reviews_public_read limits anonymous SELECT rows to status = 'approved'.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'reviews'
      AND policyname = 'reviews_public_read'
      AND cmd = 'SELECT'
      AND roles @> ARRAY['anonymous']::name[]
      AND qual ILIKE '%approved%'
  ) THEN
    RAISE EXCEPTION 'Expected reviews_public_read RLS policy for anonymous SELECT; refusing to grant table access';
  END IF;
END
$$;

GRANT SELECT ON TABLE public.reviews TO anonymous;
