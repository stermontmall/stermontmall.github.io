-- De-duplicate hourly Neon-to-Supabase order-event mirroring without
-- relying on Supabase's GENERATED ALWAYS identity column.
CREATE UNIQUE INDEX IF NOT EXISTS order_events_mirror_unique
ON public.order_events (order_ref, stage, created_at);
