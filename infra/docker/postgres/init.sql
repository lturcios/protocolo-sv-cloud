-- Development-only bootstrap for PostgreSQL (runs once, on an empty data volume).
-- Production roles are created by the runbook (ADR-0003). Passwords below are local dev values.

-- Roles (ADR-0003, skill psv-prisma-rls):
--   app_owner  owns the schema and runs migrations (DATABASE_URL_MIGRATE).
--              CREATEDB only so `prisma migrate dev` can create its shadow database.
--   app_user   API and worker (DATABASE_URL). Never SUPERUSER, never BYPASSRLS.
--   app_system documented multi-tenant jobs (DATABASE_URL_SYSTEM); access comes from
--              explicit policies added by migrations, not from BYPASSRLS.
CREATE ROLE app_owner  LOGIN PASSWORD 'dev_only_app_owner'  NOSUPERUSER NOBYPASSRLS CREATEDB   NOCREATEROLE;
CREATE ROLE app_user   LOGIN PASSWORD 'dev_only_app_user'   NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
CREATE ROLE app_system LOGIN PASSWORD 'dev_only_app_system' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;

CREATE DATABASE psv OWNER app_owner;
REVOKE ALL ON DATABASE psv FROM PUBLIC;
GRANT CONNECT ON DATABASE psv TO app_owner, app_user, app_system;

\connect psv

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Table and sequence grants are added by migrations, next to each table's RLS policy (E05-T02).
GRANT USAGE ON SCHEMA public TO app_user, app_system;
