-- PostgREST's on_conflict=source_event_id cannot infer a partial unique index.
-- A normal UNIQUE index still permits multiple NULL values, so local failover audit
-- rows remain independent while mirrored Neon rows are idempotent by source_event_id.
drop index if exists public.admin_audit_log_source_event_id_uidx;

create unique index admin_audit_log_source_event_id_uidx
  on public.admin_audit_log(source_event_id);
