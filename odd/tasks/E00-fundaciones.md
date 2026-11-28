# E00 · Fundaciones del repositorio

Documento ODD (Gentle-AI). Ruta: `odd/tasks/E00-fundaciones.md` · Espejo Engram: `odd/E00-fundaciones/tasks`
Rama: `feat/E00-fundaciones` · Ficha: `backlog/epics/E00-fundaciones.md` · Runner de pruebas: comandos funcionales (T01); vitest vía `pnpm -w test` desde E00-T03

## Specs

- S1 [E00-T01] `pnpm install` termina sin errores en un clon limpio.
- S2 [E00-T01] `pnpm turbo run build` termina sin errores (aunque no haya paquetes con código).
- S3 [E00-T01] Existen las carpetas de docs/04 §2 y `.nvmrc` contiene `22`.
- S4 [E00-T10] Existe `fixtures/sheet-profiles/MEDICION-<fecha>.md` completo con 3 hojas.
- S5 [E00-T10] Existen los escaneos de frente y vuelto.

## Tasks

- [x] E00-T01 · S1,S2,S3 · ruta: raíz + packages/config · inline · commit: 70fe49f
- [ ] E00-T10 · S4,S5 · ruta: fixtures/sheet-profiles · HUMANO (BLOCKED-HUMAN) · commit: 597d270 (plantilla)

## Log

- L1 **Objetivo de la épica:** dejar un monorepo que compila, prueba, verifica y corre localmente con servicios de desarrollo, para que todas las épicas siguientes trabajen con los mismos comandos. **Rama:** `feat/E00-fundaciones` · **Requisitos:** RG-01, NFR-MAINT-01..03, ADR-0004
- L2 2026-11-27 E00-T10 preparado: `fixtures/sheet-profiles/MEDICION-PLANTILLA.md` (instrucciones, tablas para 3 hojas, serie OQ-019, frente/vuelto, interlineado opcional, escaneo 300 dpi) y carpeta `fixtures/sheet-profiles/scans/`. Estado BLOCKED-HUMAN: falta la medición de Luis.
- L3 2026-11-27 E00-T01 excepción test-first: es andamiaje de configuración sin lógica; no hay prueba unitaria determinista con sentido. La verificación es funcional, con los comandos de la ficha.
- L4 2026-11-27 E00-T01 decisión: `typescript` fijado en 5.9.3, no en `latest` (7.0.2). Evidencia: `npm view typescript-eslint peerDependencies` → `typescript: '>=4.8.4 <6.1.0'`; typescript-eslint entra en E00-T02. `turbo` 2.11.13, `pnpm@10.33.0` en `packageManager`, Node 22.15.0 local.
- L5 2026-11-27 E00-T01 control del tsconfig base: un proyecto temporal ESM fuera del repo que extiende `packages/config/tsconfig.base.json` → `xs[0]` asignado a `number` da TS2322 (`noUncheckedIndexedAccess` activo); con `?? 0` → exit 0.
- L6 2026-11-27 E00-T01 `.gitignore` y `.editorconfig` revisados: ya cubren node_modules, dist, .turbo, coverage, .env*; sin cambios en esta tarea.
- L7 2026-11-27 E00-T01 VERIFY en clon limpio (`git clone` de la rama en un directorio temporal): `pnpm install --frozen-lockfile` → exit 0 · `pnpm turbo run build` → exit 0 ("No tasks were executed", 0 tareas) · carpetas de docs/04 §2 presentes (apps/{api,worker,web}, packages/{domain,layout-engine,pdf-renderer,num-letras,calc,fonts,api-contract,config}, infra/{docker,caddy}) · `.nvmrc` = `22`. S1 CUMPLE · S2 CUMPLE · S3 CUMPLE. DoD nivel 1: `pnpm -w lint|typecheck|test|test:golden` → exit 0 (todavía no hay tareas); sin TODO/FIXME/console.log; README con sección "Desarrollo".
- L8 2026-11-27 Hallazgo (fuera de alcance): git convierte LF→CRLF al hacer checkout en Windows (`core.autocrlf`), aunque `.editorconfig` pide `lf`. Antes de los golden files (E03-T11) conviene un `.gitattributes` con `* text=auto eol=lf`. Propuesto a Luis; no se implementa en E00-T01.
- L9 2026-11-27 E00-T01 DONE: commit 70fe49f. Siguiente elegible: E00-T02.
