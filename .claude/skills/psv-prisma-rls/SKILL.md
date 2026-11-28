---
name: psv-prisma-rls
description: Multitenancy con Prisma y PostgreSQL Row Level Security en Protocolo SV Cloud (roles, set_config por transacción, migraciones con SQL de RLS, triggers de inmutabilidad, pruebas de aislamiento). Úsala al crear o modificar tablas, migraciones o repositorios.
---

# Prisma + RLS

## Roles de base de datos (creados por `infra/docker/postgres/init.sql` en dev y por runbook en prod)
- `app_owner`: dueño del esquema, ejecuta migraciones. `DATABASE_URL_MIGRATE`.
- `app_user`: la API y el worker. Sin `BYPASSRLS`, sin `SUPERUSER`. `DATABASE_URL`.
- `app_system`: solo para jobs multi-inquilino documentados; con política especial de solo lectura sobre `protocol_books` y `deadline_alerts`. `DATABASE_URL_SYSTEM`.

## Contexto de inquilino
```ts
// apps/api/src/prisma/prisma.service.ts
async withTenant<T>(tenantId: string, fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return this.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
    return fn(tx);
  });
}
```
- `true` = local a la transacción. Nunca uses `SET` de sesión (las conexiones se reutilizan).
- Repositorios reciben `tx`; no guardan estado.

## Migraciones
1. Edita `schema.prisma`.
2. `pnpm --filter api prisma migrate dev --create-only --name <nombre>`.
3. Agrega al final de `migration.sql` el bloque RLS de cada tabla nueva (copiar de `apps/api/prisma/sql/rls/_template.sql`), índices parciales y triggers.
4. `pnpm --filter api prisma migrate dev`.
5. Corre `rls-coverage.spec.ts` y `rls.spec.ts`.

## Triggers obligatorios
```sql
CREATE OR REPLACE FUNCTION prevent_frozen_line_mutation() RETURNS trigger AS $$
BEGIN
  IF OLD.status = 'FROZEN' THEN
    RAISE EXCEPTION 'PSV-LINE-001: frozen line cannot be modified or deleted';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER trg_frozen_lines BEFORE UPDATE OR DELETE ON instrument_lines
  FOR EACH ROW EXECUTE FUNCTION prevent_frozen_line_mutation();

CREATE UNIQUE INDEX uq_frozen_position ON instrument_lines (book_id, folio, side, line_no) WHERE status = 'FROZEN';

CREATE OR REPLACE FUNCTION prevent_audit_mutation() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'PSV-AUD-001: audit log is append-only'; END $$ LANGUAGE plpgsql;
CREATE TRIGGER trg_audit_immutable BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_mutation();
```
Nota: congelar un renglón es `UPDATE status DRAFT→FROZEN`; el trigger lo permite porque `OLD.status = 'DRAFT'`.

## Pruebas
- `rls-coverage.spec.ts`: consulta `information_schema.columns` (tablas con `tenant_id`) y `pg_class.relrowsecurity/relforcerowsecurity`; falla si falta alguna.
- `rls.spec.ts`: crea inquilinos A y B; con contexto B intenta leer/actualizar/borrar filas de A en cada modelo → 0 filas o error.
- Sin contexto (`app.tenant_id` vacío) → 0 filas.
