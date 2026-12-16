# Prisma Postgres access and failover constraints

Updated: 2026-12-16

## Provider limitation

Prisma Postgres does not support custom PostgreSQL roles. Its connection credentials have full database access; separate connection strings cannot be restricted to read-only, specific tables, schemas, or roles. Attempts to create roles or grant/revoke privileges fail with restricted-superuser errors.

Therefore this repository must not attempt to create a `prisma_application` role, grant column-level privileges, or rely on database-enforced RLS as a security boundary on Prisma Postgres.

## Required application security boundary

- Keep every Prisma connection string in server-side secrets only.
- Never put Prisma credentials in browser JavaScript, static HTML, public environment variables, or client-visible API responses.
- Route all Prisma access through a trusted server-side API/service.
- Expose explicit allowlisted storefront read operations; reject arbitrary SQL and all client-requested mutations.
- Validate and authorize every request server-side. Admin identity must come from verified authentication, never a client-supplied user ID or role.
- Keep operational writes on the existing Neon → Supabase paths until a separate, tested write/failover design is approved.
- Do not describe Prisma as read-only at the database credential level. Read-only is an application-layer policy only.

## Current rollout status

- Prisma schema bootstrap and initial data import completed.
- The attempted database-role/RLS workflow failed because Prisma Postgres rejects GRANT/REVOKE for its restricted superuser connection. That workflow is retired.
- No Prisma gateway, ongoing replication, production routing, or end-to-end failover has been deployed or verified.
- Neon → Supabase remains the only active production failover.

## Verification required before production use

1. Gateway tests prove only allowlisted reads can be called and no raw SQL is accepted.
2. Browser bundle/network inspection confirms no Prisma credential is exposed.
3. Replication covers required catalog and operational records with conflict/outbox preservation.
4. Read failover, write protection, recovery, and failback tests pass.
5. Production routing changes only after explicit review and end-to-end verification.
