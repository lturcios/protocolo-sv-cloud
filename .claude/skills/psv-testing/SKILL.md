---
name: psv-testing
description: Cómo escribir y ejecutar pruebas en Protocolo SV Cloud (Vitest, fast-check, golden JSON y PDF, testcontainers, Playwright, axe) y cómo registrar evidencia test-first. Úsala en toda tarea que agregue o cambie comportamiento.
---

# Pruebas

Referencia: `docs/12-TEST-STRATEGY.md`.

## Test-first (registro obligatorio)
En el `## Log` del ODD:
```
L7 2026-12-03 E03-T04 RED: vitest packages/layout-engine -t "breaks before overflow" → 1 failed (expected 3 lines, got 1)
L8 2026-12-03 E03-T04 GREEN: 12 passed · REFACTOR: extraído measureWord()
```

## Convenciones
- Archivos: `*.test.ts` (unit), `*.prop.test.ts` (propiedades), `*.e2e-spec.ts` (API), `e2e/*.spec.ts` (Playwright).
- Nombres de pruebas en inglés, descriptivos; datos ficticios.
- fast-check: `fc.assert(fc.property(...), { numRuns: 500, seed: Number(process.env.FC_SEED ?? 42) })`. Reporta la semilla en fallos. En `@psv/layout-engine` (sin `process`, ADR-0001) usa `seed: inject('fcSeed')` de `vitest`: el preset `definePsvVitestConfig` la provee desde `FC_SEED` (por defecto 42).
- Reloj: `FixedClock('2026-03-15T16:00:00Z')`.
- testcontainers: imagen `postgres:16-alpine`; aplicar migraciones + SQL; un contenedor por suite de archivo.
- Playwright: `baseURL` local, proyectos `desktop-1280`, `tablet-768`, `mobile-360`; `@axe-core/playwright` en pantallas principales.

## Golden
- Nunca actualices golden "para que pase". Si el cambio es intencional: `pnpm --filter <pkg> golden:update`, revisa el diff, explica en el Log, sube versión si es el motor.

## Cobertura
Umbrales en `vitest.config.ts` de cada paquete según NFR-MAINT-01; la prueba falla si baja.
