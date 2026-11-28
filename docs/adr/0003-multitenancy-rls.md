# ADR-0003 — Multitenancy con PostgreSQL RLS

Estado: Aceptado · Fecha: 2026-11-27

## Contexto
Datos altamente sensibles de múltiples notarios en una base compartida. Un error de filtro en el código no debe exponer datos de otro notario.

## Opciones
1. Base de datos por inquilino. Aislamiento máximo, operación costosa.
2. Esquema por inquilino. Migraciones complejas.
3. **Base compartida con `tenant_id` + RLS forzado**, contexto por transacción.

## Decisión
Opción 3, coherente con el stack habitual de Luis.
- Cada tabla de negocio tiene `tenant_id uuid not null`.
- `ALTER TABLE … ENABLE ROW LEVEL SECURITY; ALTER TABLE … FORCE ROW LEVEL SECURITY;`
- Política: `USING (tenant_id = current_setting('app.tenant_id')::uuid) WITH CHECK (tenant_id = current_setting('app.tenant_id')::uuid)`.
- La aplicación se conecta con un rol `app_user` **sin** `BYPASSRLS`; las migraciones usan `app_owner`.
- Prisma: extensión que envuelve cada operación en `$transaction` ejecutando primero `SELECT set_config('app.tenant_id', $1, true)`.
- Tareas de sistema (alertas multi-inquilino, respaldos) usan un rol `app_system` explícito y auditado, solo en el worker.

## Consecuencias
- + Defensa en profundidad.
- − Cada consulta va en transacción; vigilar rendimiento (índices que empiecen por `tenant_id`).

## Verificación
Suite `rls.spec.ts` con dos inquilinos: lecturas, escrituras, updates y deletes cruzados deben fallar o devolver vacío para cada tabla (prueba generada recorriendo el modelo Prisma).
