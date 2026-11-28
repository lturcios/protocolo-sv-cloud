# ADR-0004 — Monorepo pnpm + Turborepo

Estado: Aceptado · Fecha: 2026-11-27

## Decisión
pnpm workspaces + Turborepo. Paquetes puros (`domain`, `layout-engine`, `pdf-renderer`, `num-letras`, `calc`, `fonts`, `api-contract`, `config`) compilados con `tsc` (ESM, `exports` en package.json). Apps `api`, `worker`, `web`.

## Razones
- Compartir el motor entre web, API y worker sin publicar paquetes.
- Caché de tareas (`build`, `test`, `lint`, `typecheck`) con Turborepo.

## Reglas
- Scripts estándar en cada paquete: `build`, `dev`, `lint`, `typecheck`, `test`, y `test:golden` donde aplique.
- `pnpm -w verify` = `turbo run lint typecheck test test:golden`.
- Versión de Node fijada en `.nvmrc` y `engines`.
