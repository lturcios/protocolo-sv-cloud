# E00 · Fundaciones del repositorio

Documento ODD (Gentle-AI). Ruta: `odd/tasks/E00-fundaciones.md` · Espejo Engram: `odd/E00-fundaciones/tasks`
Rama: `feat/E00-fundaciones` · Ficha: `backlog/epics/E00-fundaciones.md` · Runner de pruebas: comandos funcionales (T01); vitest vía `pnpm -w test` desde E00-T03

## Specs

- S1 [E00-T01] `pnpm install` termina sin errores en un clon limpio.
- S2 [E00-T01] `pnpm turbo run build` termina sin errores (aunque no haya paquetes con código).
- S3 [E00-T01] Existen las carpetas de docs/04 §2 y `.nvmrc` contiene `22`.
- S4 [E00-T10] Existe `fixtures/sheet-profiles/MEDICION-<fecha>.md` completo con 3 hojas.
- S5 [E00-T10] Existen los escaneos de frente y vuelto.
- S6 [E00-T11] Existe `.gitattributes` en la raíz con `* text=auto eol=lf` y las reglas `binary` para imágenes, PDF y fuentes.
- S7 [E00-T11] En un clon nuevo hecho en Windows con `core.autocrlf=true`, `git ls-files --eol` no muestra ningún archivo de texto con `w/crlf`.
- S8 [E00-T11] Un archivo `.png` versionado aparece como `-text` en `git ls-files --eol`.
- S9 [E00-T02] `pnpm -w lint` pasa en el repo.
- S10 [E00-T02] Un archivo de prueba en `packages/domain` que importe de `apps/api` produce error de lint (prueba documentada en el Log y luego eliminada).
- S11 [E00-T02] Un archivo en `packages/layout-engine` que use `document` produce error de lint.
- S12 [E00-T02] Un commit sin `[EXX-TNN]` es rechazado por commitlint.

## Tasks

- [x] E00-T01 · S1,S2,S3 · ruta: raíz + packages/config · inline · commit: 70fe49f
- [ ] E00-T10 · S4,S5 · ruta: fixtures/sheet-profiles · HUMANO (BLOCKED-HUMAN) · commit: 597d270 (plantilla)
- [x] E00-T11 · S6,S7,S8 · ruta: .gitattributes + docs/17 · inline · commit: fffa83f
- [x] E00-T02 · S9,S10,S11,S12 · ruta: raíz (eslint, prettier, dependency-cruiser, husky, commitlint) + packages/config + docs/17 · inline · commit: 8a0e5fe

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
- L10 2026-11-27 Pedido de Luis (literal): "Agregalo como tarea nueva al final de E00; pero tambien creo que será necesario renombrar la rama a main por compatibilidad a Github para cuando yo empiece a hacer push de los commits".
- L11 2026-11-27 Agregada E00-T11 (LF con `.gitattributes`, S6-S8) al final de E00. E00-T02 pasa a depender también de E00-T11: con CRLF en el checkout de Windows, `prettier --check` fallaría en todos los archivos. Siguiente elegible pasa a ser E00-T03.
- L12 2026-11-27 Rama `master` renombrada a `main` (`git branch -m master main`); no había remoto. `feat/E00-fundaciones` sigue basada en `9aeb0fe`. Nota: el `init.defaultBranch` global de Luis sigue en `master`; no se tocó la configuración global.
- L13 2026-11-27 E00-T11 runner: comandos git funcionales (`git ls-files --eol` en clon nuevo); no aplica Vitest.
- L14 2026-11-27 E00-T11 RED: clon nuevo de la rama con `core.autocrlf=true` → `git ls-files --eol` muestra 110 `i/lf w/crlf` y 13 `i/none w/none` (archivos vacíos .gitkeep). Índice del repo: 110 `i/lf` (sin CRLF guardado).
- L15 2026-11-27 E00-T11 `.gitattributes` creado (`* text=auto eol=lf` + `binary` para png, jpg, jpeg, pdf, ttf, otf, woff, woff2 e ico) y docs/17 §Git documentado. `git add --renormalize -- . ':!.gitignore' ':!.engram'` no produjo cambios de fin de línea (el índice ya era LF), así que no hace falta un commit de normalización aparte. Se excluyeron el `.gitignore` y `.engram/` pendientes de Luis.
- L16 2026-11-27 E00-T11 GREEN en un clon nuevo (`git clone -c core.autocrlf=true`): 111 `i/lf w/lf`, 13 `i/none w/none`, 0 `w/crlf`, 0 archivos de texto con bytes CR. Un `probe.png` temporal (solo en el clon desechable) con bytes CRLF → `i/-text w/-text attr/-text` y bytes idénticos a los escritos. S6 CUMPLE (fffa83f) · S7 CUMPLE · S8 CUMPLE. DoD nivel 1: `pnpm -w lint|typecheck|test|test:golden` → exit 0.
- L17 2026-11-27 E00-T11 DONE: commit fffa83f. Siguiente elegible: E00-T02 (ya tiene T01 y T11 en DONE).
- L18 2026-11-27 E00-T02 runner: comandos funcionales (`pnpm -w lint`, `pnpm exec commitlint`, `git commit` con los hooks). Dependencias instaladas, versiones exactas, todas de la lista aprobada de docs/04 §5: eslint 10.16.0, @eslint/js 10.0.1, @typescript-eslint/parser y eslint-plugin 8.74.0, prettier 3.10.1, husky 9.1.7, lint-staged 17.6.2, @commitlint/cli y config-conventional 21.2.4, dependency-cruiser 18.9.0.
- L19 2026-11-27 E00-T02 decisiones: (a) límites entre paquetes con **dependency-cruiser** (opción aprobada en docs/04 §2), no con eslint-plugin-boundaries: resuelve los imports `.js`→`.ts` (NodeNext) y los symlinks `@psv/*` sin agregar un resolver no aprobado. (b) No se instaló plugin de orden de imports ni eslint-config-prettier: no están en la lista aprobada; el orden de imports queda fuera (paso sugerido, no criterio de aceptación). (c) Prettier formatea código y configuración; ignora `*.md`, `.claude/` y `fixtures/` (con `--check .` habría reescrito 87 archivos de la especificación y de los datos de prueba, entre ellos el HTML pegado de Word). (d) `pnpm -w lint` corre en la raíz sobre todo el monorepo; está registrado en turbo como tarea raíz `//#lint` (sin caché) para que `turbo run lint` (verify de ADR-0004) lo incluya. (e) Se agregaron las reglas que piden ADR-0001 (`no-restricted-properties` measureText/getBoundingClientRect en sheet-view) y ADR-0007 (sin texto JSX literal en `features/`).
- L20 2026-11-27 E00-T02 RED: con archivos de prueba `packages/domain/src/lint-probe.ts` (importa `../../../apps/api/src/lint-probe-target.js`) y `packages/layout-engine/src/lint-probe.ts` (usa `document`), `pnpm -w lint` (entonces `turbo run lint`, sin tareas) → exit 0. Los dos casos pasaban sin error.
- L21 2026-11-27 E00-T02 GREEN: ESLint → `no-restricted-globals` en layout-engine/lint-probe.ts por `document` (S11). dependency-cruiser → `packages-not-to-apps: packages/domain/src/lint-probe.ts → apps/api/src/lint-probe-target.ts` (S10). Pruebas extra: domain → `@psv/config/eslint` da `leaf-packages-no-internal-deps` (el symlink se resuelve a la ruta real); domain → archivo propio sin violación (la regla con `$1` funciona); layout-engine → `node:fs` da error en ESLint (`no-restricted-imports`) y en depcruise (`layout-engine-no-node-builtins`). Archivos de prueba eliminados (apps/api/src, packages/domain/src, packages/layout-engine/src).
- L22 2026-11-27 E00-T02 commitlint: `chore: no task id` → 1; `feat(api): add health endpoint [E00-T06]` → 0; `[E00-T6]` → 1; ID no al final → 1; `chore(release): v0.1.0` → 0; tipo `style` → 1; los 6 commits existentes de la rama → 0. `git commit --allow-empty -m "chore: no task id"` real → rechazado por husky commit-msg y HEAD sin cambios (S12).
- L23 2026-11-28 E00-T02 VERIFY: `pnpm -w lint` → exit 0 (S9); `pnpm turbo run lint` → 1 tarea (`//#lint`); `pnpm -w typecheck|test|test:golden` → exit 0. Commit 8a0e5fe pasó por los hooks reales (lint-staged + commitlint). Clon limpio: `pnpm install --frozen-lockfile` → 0, `core.hooksPath=.husky/_`, `pnpm -w lint` → 0, commit sin ID → 1, commit con ID → 0. S9 CUMPLE · S10 CUMPLE · S11 CUMPLE · S12 CUMPLE. DoD específica: docs/17 §Git documenta `--no-verify` / `HUSKY=0` para emergencias. Nota: dependency-cruiser imprime un falso "globally installed" solo cuando corre desde `pnpm run`; usa el binario local y no afecta el resultado. `scripts/backlog-check.mjs` reformateado con Prettier (sin cambios de lógica; `node scripts/backlog-check.mjs` sigue OK).
- L24 2026-11-28 E00-T02 DONE: commit 8a0e5fe. Siguiente elegible: E00-T03.
