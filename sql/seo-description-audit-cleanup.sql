-- Stermont Arcade: audit and clean leaked internal sourcing / pricing language.
-- Neon PostgreSQL only. This script is NOT executed by the SEO build.
-- It backs up affected product descriptions, metadata and alt text before updating them.
-- No tables or rows are dropped.

BEGIN;

CREATE SCHEMA IF NOT EXISTS archive;

CREATE TABLE IF NOT EXISTS archive.seo_description_leak_backup_20261207 (
  id text PRIMARY KEY,
  slug text,
  name text,
  description text,
  meta_description text,
  meta_title text,
  seo_title text,
  alt_text text,
  backed_up_at timestamptz NOT NULL DEFAULT now()
);

-- 1) Audit: review these rows before running the cleanup transaction.
SELECT id, slug, name, description, meta_description, meta_title, seo_title, alt_text
FROM public.products
WHERE concat_ws(' ', description, meta_description, meta_title, seo_title, alt_text) ~*
  '(Agropests|AgriGuard|supplier[- ]listed retail price|supplier reference price|baseline cost|source price|retail estimate|[0-9]+([.][0-9]+)?[[:space:]]*(%|percent)[[:space:]]*(markup|margin)|(markup|margin)[[:space:]]*(of|at|=)?[[:space:]]*[0-9]+([.][0-9]+)?[[:space:]]*(%|percent))'
ORDER BY slug;

-- 2) Preserve the original text. Existing backup fields are not overwritten.
INSERT INTO archive.seo_description_leak_backup_20261207
  (id, slug, name, description, meta_description, meta_title, seo_title, alt_text)
SELECT id, slug, name, description, meta_description, meta_title, seo_title, alt_text
FROM public.products
WHERE concat_ws(' ', description, meta_description, meta_title, seo_title, alt_text) ~*
  '(Agropests|AgriGuard|supplier[- ]listed retail price|supplier reference price|baseline cost|source price|retail estimate|[0-9]+([.][0-9]+)?[[:space:]]*(%|percent)[[:space:]]*(markup|margin)|(markup|margin)[[:space:]]*(of|at|=)?[[:space:]]*[0-9]+([.][0-9]+)?[[:space:]]*(%|percent))'
ON CONFLICT (id) DO NOTHING;

-- 3) Remove complete sentences containing internal sourcing or markup language.
-- Decimal product values such as 1.8 EC are not sentence boundaries because punctuation
-- is followed by a digit rather than whitespace.
WITH cleaned AS (
  SELECT
    id,
    trim(regexp_replace(coalesce(description, ''),
      '(^|[.!?][[:space:]]+)[^.!?]*(Agropests|AgriGuard|supplier[- ]listed retail price|supplier reference price|baseline cost|source price|retail estimate|[0-9]+([.][0-9]+)?[[:space:]]*(%|percent)[[:space:]]*(markup|margin)|(markup|margin)[[:space:]]*(of|at|=)?[[:space:]]*[0-9]+([.][0-9]+)?[[:space:]]*(%|percent))[^.!?]*([.!?]|$)', '\1', 'gi')) AS description,
    trim(regexp_replace(coalesce(meta_description, ''),
      '(^|[.!?][[:space:]]+)[^.!?]*(Agropests|AgriGuard|supplier[- ]listed retail price|supplier reference price|baseline cost|source price|retail estimate|[0-9]+([.][0-9]+)?[[:space:]]*(%|percent)[[:space:]]*(markup|margin)|(markup|margin)[[:space:]]*(of|at|=)?[[:space:]]*[0-9]+([.][0-9]+)?[[:space:]]*(%|percent))[^.!?]*([.!?]|$)', '\1', 'gi')) AS meta_description,
    trim(regexp_replace(coalesce(meta_title, ''),
      '(^|[.!?][[:space:]]+)[^.!?]*(Agropests|AgriGuard|supplier[- ]listed retail price|supplier reference price|baseline cost|source price|retail estimate|[0-9]+([.][0-9]+)?[[:space:]]*(%|percent)[[:space:]]*(markup|margin)|(markup|margin)[[:space:]]*(of|at|=)?[[:space:]]*[0-9]+([.][0-9]+)?[[:space:]]*(%|percent))[^.!?]*([.!?]|$)', '\1', 'gi')) AS meta_title,
    trim(regexp_replace(coalesce(seo_title, ''),
      '(^|[.!?][[:space:]]+)[^.!?]*(Agropests|AgriGuard|supplier[- ]listed retail price|supplier reference price|baseline cost|source price|retail estimate|[0-9]+([.][0-9]+)?[[:space:]]*(%|percent)[[:space:]]*(markup|margin)|(markup|margin)[[:space:]]*(of|at|=)?[[:space:]]*[0-9]+([.][0-9]+)?[[:space:]]*(%|percent))[^.!?]*([.!?]|$)', '\1', 'gi')) AS seo_title,
    trim(regexp_replace(coalesce(alt_text, ''),
      '(^|[.!?][[:space:]]+)[^.!?]*(Agropests|AgriGuard|supplier[- ]listed retail price|supplier reference price|baseline cost|source price|retail estimate|[0-9]+([.][0-9]+)?[[:space:]]*(%|percent)[[:space:]]*(markup|margin)|(markup|margin)[[:space:]]*(of|at|=)?[[:space:]]*[0-9]+([.][0-9]+)?[[:space:]]*(%|percent))[^.!?]*([.!?]|$)', '\1', 'gi')) AS alt_text
  FROM public.products
  WHERE concat_ws(' ', description, meta_description, meta_title, seo_title, alt_text) ~*
    '(Agropests|AgriGuard|supplier[- ]listed retail price|supplier reference price|baseline cost|source price|retail estimate|[0-9]+([.][0-9]+)?[[:space:]]*(%|percent)[[:space:]]*(markup|margin)|(markup|margin)[[:space:]]*(of|at|=)?[[:space:]]*[0-9]+([.][0-9]+)?[[:space:]]*(%|percent))'
)
UPDATE public.products AS p
SET
  description = nullif(cleaned.description, ''),
  meta_description = nullif(cleaned.meta_description, ''),
  meta_title = nullif(cleaned.meta_title, ''),
  seo_title = nullif(cleaned.seo_title, ''),
  alt_text = nullif(cleaned.alt_text, '')
FROM cleaned
WHERE p.id = cleaned.id
RETURNING p.id, p.slug, p.name;

-- 4) Verify no matching leakage remains.
SELECT count(*) AS remaining_leaked_products
FROM public.products
WHERE concat_ws(' ', description, meta_description, meta_title, seo_title, alt_text) ~*
  '(Agropests|AgriGuard|supplier[- ]listed retail price|supplier reference price|baseline cost|source price|retail estimate|[0-9]+([.][0-9]+)?[[:space:]]*(%|percent)[[:space:]]*(markup|margin)|(markup|margin)[[:space:]]*(of|at|=)?[[:space:]]*[0-9]+([.][0-9]+)?[[:space:]]*(%|percent))';

COMMIT;
