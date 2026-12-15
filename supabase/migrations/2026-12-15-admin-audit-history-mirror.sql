-- Stable source identity for append-only Neon admin audit events.
-- Local Supabase emergency-admin entries keep source_event_id NULL and remain independent.
alter table public.admin_audit_log
  add column if not exists source_event_id bigint;

create unique index if not exists admin_audit_log_source_event_id_uidx
  on public.admin_audit_log(source_event_id)
  where source_event_id is not null;
