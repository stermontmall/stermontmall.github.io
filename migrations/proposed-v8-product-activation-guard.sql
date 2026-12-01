-- PROPOSED ONLY: review against production schema before applying.
-- Version 8 fail-closed activation guard.
CREATE OR REPLACE FUNCTION public.v8_guard_product_activation()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE row_json jsonb := to_jsonb(NEW); description_text text; name_text text; searchable text;
BEGIN
  IF COALESCE((row_json->>'active')::boolean, false) IS NOT TRUE THEN RETURN NEW; END IF;
  name_text := COALESCE(row_json->>'name', row_json->>'title', '');
  description_text := COALESCE(row_json->>'description', '');
  searchable := lower(name_text || ' ' || description_text || ' ' || COALESCE(row_json->>'attributes',''));
  IF btrim(name_text) = '' OR length(btrim(description_text)) < 80
     OR searchable ~ '(not confirmed|to be confirmed|details pending|unknown specification|unknown ingredient|tbc|\[insert)'
     OR description_text ~* '&lt;(h[1-6]|p|strong)([ >])' THEN
    RAISE EXCEPTION 'Version 8 quality hold: product failed pre-activation content validation' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS v8_product_activation_guard ON public.products;
CREATE TRIGGER v8_product_activation_guard BEFORE INSERT OR UPDATE OF active ON public.products FOR EACH ROW EXECUTE FUNCTION public.v8_guard_product_activation();
