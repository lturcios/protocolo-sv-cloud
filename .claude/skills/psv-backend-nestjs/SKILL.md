---
name: psv-backend-nestjs
description: Convenciones de apps/api y apps/worker (NestJS, módulos, DTO con zod, errores, autenticación, colas BullMQ, bitácora). Úsala en cualquier tarea de backend.
---

# Backend NestJS

## Módulo tipo
```
src/books/
  books.module.ts
  books.controller.ts      # rutas, sin lógica
  books.service.ts         # lógica de aplicación, transacciones
  books.repository.ts      # Prisma con contexto de inquilino
  dto/create-book.dto.ts   # createZodDto(CreateBookSchema) desde @psv/api-contract
  books.service.spec.ts
  books.e2e-spec.ts        # supertest + testcontainers
```

## Reglas
- Validación con `nestjs-zod` (`ZodValidationPipe` global). Esquemas en `@psv/api-contract`, reutilizados por la web.
- Autenticación: guard global JWT (access token en cookie), `@Public()` para excepciones. `@CurrentUser()`, `@CurrentTenant()`.
- Cada request autenticada ejecuta repositorios dentro de `prisma.withTenant(tenantId, tx => …)` (ver skill `psv-prisma-rls`). Nunca uses el cliente base en servicios de negocio.
- Errores: lanzar `DomainError(code, i18nKey, details?)`; filtro global → HTTP 400/404/409/422 según `code` (tabla en `packages/domain/src/errors.ts`). Nunca devolver stack traces.
- Bitácora: `AuditService.log(tx, {action, entity, entityId, summary})` dentro de la misma transacción del cambio. `summary` sin datos personales.
- Logs: `nestjs-pino` con `redact` (ver skill `psv-security-privacy`). `requestId` en cada log.
- Reloj: inyectar `Clock` (`now(): Date`) para plazos y pruebas.
- Colas: `@nestjs/bullmq`. Nombres: `render-pdf`, `deadline-alerts`, `export-tenant`. Jobs idempotentes (clave = id del recurso); reintentos 3 con backoff exponencial; resultado en BD, no en Redis.
- Worker usa el mismo `PrismaService`; los jobs llevan `tenantId` y se ejecutan con `withTenant`. Solo `deadline-alerts` usa `app_system` para listar libros de todos los inquilinos, y luego procesa cada uno con `withTenant`.
- Endpoints REST en plural, prefijo `/api/v1`. Paginación por cursor (`?cursor=&limit=`, máximo 100).
- Health: `/api/v1/health` (db, redis, s3).

## Pruebas
- Unitarias de servicios con repositorios falsos.
- Integración con PostgreSQL real (testcontainers) aplicando migraciones + SQL RLS.
- Cada endpoint: caso feliz, validación, no autenticado, otro inquilino.
