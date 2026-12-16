-- Applied to Supabase project stermont-fallback on 2026-12-16.
-- mpesa_stk_requests had RLS off, so anyone with the public key could read or change it.
-- No policies are needed: the mpesa_* SECURITY DEFINER functions run as postgres and bypass RLS.
ALTER TABLE public.mpesa_stk_requests ENABLE ROW LEVEL SECURITY;
