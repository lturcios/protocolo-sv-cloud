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

## Tasks

- [x] E00-T01 · S1,S2,S3 · ruta: raíz + packages/config · inline · commit: 70fe49f
- [ ] E00-T10 · S4,S5 · ruta: fixtures/sheet-profiles · HUMANO (BLOCKED-HUMAN) · commit: 597d270 (plantilla)
- [x] E00-T11 · S6,S7,S8 · ruta: .gitattributes + docs/17 · inline · commit: fffa83f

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
