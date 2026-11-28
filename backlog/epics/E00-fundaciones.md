# E00 · Fundaciones del repositorio

**Objetivo de la épica:** dejar un monorepo que compila, prueba, verifica y corre localmente con servicios de desarrollo, para que todas las épicas siguientes trabajen con los mismos comandos.
**Rama:** `feat/E00-fundaciones` · **Requisitos:** RG-01, NFR-MAINT-01..03, ADR-0004

---

### E00-T01 — Inicializar monorepo pnpm + Turborepo
- **Objetivo:** estructura base del monorepo con `package.json` raíz, `pnpm-workspace.yaml`, `turbo.json`, `.nvmrc` (22), `packages/config` con `tsconfig.base.json`.
- **Por qué:** todo lo demás depende de una base común (ADR-0004).
- **Refs:** docs/04 §2, ADR-0004, docs/17
- **Depende de:** —
- **Skills:** psv-workflow
- **Tamaño:** S · **HUMANO:** no
- **Pasos sugeridos:**
  1. `pnpm init` raíz con `"private": true`, `"packageManager": "pnpm@<versión instalada>"`, `"engines": {"node": ">=22"}`.
  2. `pnpm-workspace.yaml` con `apps/*`, `packages/*`.
  3. `turbo.json` con tareas `build`, `dev` (persistent, sin caché), `lint`, `typecheck`, `test`, `test:golden`, `e2e`.
  4. `packages/config/tsconfig.base.json` con las opciones de docs/17 (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `module: NodeNext`, `target: ES2022`).
  5. Crear carpetas vacías (`.gitkeep`) de apps y packages listados en docs/04 §2.
  6. Revisar y completar `.gitignore` y `.editorconfig` (ya incluidos en el kit).
- **Criterios de aceptación:**
  1. `pnpm install` termina sin errores en un clon limpio.
  2. `pnpm turbo run build` termina sin errores (aunque no haya paquetes con código).
  3. Existen las carpetas de docs/04 §2 y `.nvmrc` contiene `22`.
- **DoD específica:** README raíz conserva la sección "Cómo usarlo" y agrega "Desarrollo".
- **Verificación:** `pnpm install && pnpm turbo run build`

### E00-T02 — Lint, formato y ganchos de git
- **Objetivo:** ESLint (flat config) + Prettier + reglas de límites entre paquetes + husky + lint-staged + commitlint.
- **Por qué:** calidad uniforme y cumplimiento de las reglas de dependencia (docs/04 §2) desde el día uno.
- **Refs:** docs/04 §2 reglas de dependencia, docs/17, ADR-0001 (regla de medición), ADR-0007
- **Depende de:** E00-T01, E00-T11
- **Skills:** psv-workflow
- **Tamaño:** M · **HUMANO:** no
- **Pasos sugeridos:**
  1. `packages/config/eslint` con config compartida (typescript-eslint strict, import order).
  2. `eslint-plugin-boundaries` o `dependency-cruiser` con las reglas de docs/04 §2.
  3. Regla `no-restricted-globals`/`no-restricted-imports` para `packages/layout-engine` (sin `document`, `window`, `fs`, `path`, `Buffer`).
  4. Prettier (printWidth 100, singleQuote, trailingComma all).
  5. husky `pre-commit` → lint-staged; `commit-msg` → commitlint con regla que exige `[EXX-TNN]` al final del encabezado (excepto `chore(release)`).
- **Criterios de aceptación:**
  1. `pnpm -w lint` pasa en el repo.
  2. Un archivo de prueba en `packages/domain` que importe de `apps/api` produce error de lint (prueba documentada en el Log y luego eliminada).
  3. Un archivo en `packages/layout-engine` que use `document` produce error de lint.
  4. Un commit sin `[EXX-TNN]` es rechazado por commitlint.
- **DoD específica:** documentar en docs/17 cómo saltarse el hook en emergencias (no se usa en el flujo normal).
- **Verificación:** `pnpm -w lint`

### E00-T03 — Preset de Vitest y cobertura
- **Objetivo:** `packages/config/vitest` con preset común y umbrales de cobertura por paquete (NFR-MAINT-01).
- **Por qué:** test-first en todos los paquetes con la misma configuración.
- **Refs:** docs/12, NFR-MAINT-01
- **Depende de:** E00-T01
- **Skills:** psv-testing
- **Tamaño:** S · **HUMANO:** no
- **Pasos sugeridos:**
  1. Preset con `coverage.provider = 'v8'`, reporters `text` y `json-summary`.
  2. Script raíz `test` → `turbo run test`.
  3. Paquete de ejemplo temporal con una prueba RED→GREEN para validar el pipeline.
- **Criterios de aceptación:**
  1. `pnpm -w test` ejecuta Vitest en todos los paquetes que tengan pruebas.
  2. Un paquete con cobertura por debajo de su umbral hace fallar `pnpm -w test`.
- **DoD específica:** —
- **Verificación:** `pnpm -w test`

### E00-T04 — Servicios de desarrollo con Docker Compose
- **Objetivo:** `infra/docker/compose.dev.yml` con postgres:16-alpine (roles `app_owner`, `app_user`, `app_system` vía `infra/docker/postgres/init.sql`), redis:7-alpine, minio (+ bucket `psv-dev` creado por un contenedor `mc`), mailpit.
- **Por qué:** entorno reproducible; los roles de BD son la base de RLS (ADR-0003).
- **Refs:** ADR-0003, skill psv-prisma-rls §Roles
- **Depende de:** E00-T01
- **Skills:** psv-prisma-rls
- **Tamaño:** M · **HUMANO:** no
- **Pasos sugeridos:**
  1. Volúmenes nombrados; puertos 5432, 6379, 9000/9001, 8025/1025.
  2. `init.sql`: crear base `psv`, roles con contraseñas de desarrollo, `app_user` sin BYPASSRLS, extensión `pg_trgm`.
  3. Healthchecks en cada servicio.
- **Criterios de aceptación:**
  1. `docker compose -f infra/docker/compose.dev.yml up -d` deja los 4 servicios `healthy`.
  2. `psql` como `app_user` muestra `rolbypassrls = false` en `pg_roles`.
  3. El bucket `psv-dev` existe en MinIO.
- **DoD específica:** excepción a test-first documentada (verificación funcional con comandos).
- **Verificación:** `docker compose -f infra/docker/compose.dev.yml ps` y consultas documentadas en el Log

### E00-T05 — Variables de entorno y configuración validada
- **Objetivo:** `.env.example` completo y módulo de configuración con zod que falla al arrancar si falta algo.
- **Por qué:** evitar errores silenciosos y secretos en el código.
- **Refs:** docs/11 §Gestión de secretos
- **Depende de:** E00-T04
- **Skills:** psv-security-privacy
- **Tamaño:** S · **HUMANO:** no
- **Pasos sugeridos:**
  1. Variables: `NODE_ENV`, `APP_URL`, `API_URL`, `DATABASE_URL`, `DATABASE_URL_MIGRATE`, `DATABASE_URL_SYSTEM`, `REDIS_URL`, `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_REGION`, `SMTP_URL`, `MAIL_FROM`, `JWT_SECRET`, `MFA_ENC_KEY`, `FILE_KEK`, `TZ_DISPLAY=America/El_Salvador`.
  2. `packages/config/src/env.ts` exporta `loadEnv(schema)`; cada app define su esquema.
- **Criterios de aceptación:**
  1. Arrancar la API sin `JWT_SECRET` termina con un mensaje claro que nombra la variable faltante.
  2. `.env.example` no contiene valores reales (solo marcadores).
- **DoD específica:** —
- **Verificación:** prueba unitaria de `loadEnv`

### E00-T06 — Esqueletos de apps (api, worker, web)
- **Objetivo:** NestJS `apps/api` con `/api/v1/health`, NestJS standalone `apps/worker` que se conecta a Redis, `apps/web` Vite + React + Tailwind + shadcn/ui inicializado con una página "Protocolo SV Cloud".
- **Por qué:** comprobar que el pipeline de monorepo funciona con apps reales.
- **Refs:** docs/04 §2
- **Depende de:** E00-T02, E00-T03, E00-T05
- **Skills:** psv-backend-nestjs, psv-frontend-react
- **Tamaño:** M · **HUMANO:** no
- **Pasos sugeridos:**
  1. Generar apps manualmente (sin CLI global) con dependencias aprobadas.
  2. `pnpm dev` en raíz levanta las tres con turbo.
  3. Prueba e2e mínima de `/health` con supertest.
- **Criterios de aceptación:**
  1. `pnpm dev` levanta api (3000), web (5173) y worker sin errores.
  2. `GET /api/v1/health` responde 200 con `{status:'ok', db, redis, s3}` reales.
  3. La web muestra el título y usa un componente shadcn (Button).
- **DoD específica:** —
- **Verificación:** `pnpm -w test` + captura en evidencia

### E00-T07 — Script verify y CI
- **Objetivo:** `pnpm -w verify` y workflow de GitHub Actions equivalente (lint, typecheck, test, test:golden con poppler instalado).
- **Por qué:** la DoD depende de un único comando confiable.
- **Refs:** docs/13, ADR-0004
- **Depende de:** E00-T06
- **Skills:** psv-testing
- **Tamaño:** S · **HUMANO:** no
- **Pasos sugeridos:**
  1. Script raíz `verify`: `turbo run lint typecheck test test:golden`.
  2. `.github/workflows/ci.yml` con pnpm cache, servicios postgres/redis para pruebas de integración, `apt-get install poppler-utils`.
- **Criterios de aceptación:**
  1. `pnpm -w verify` existe y pasa.
  2. El workflow es YAML válido (`actionlint` si está disponible, o revisión documentada).
- **DoD específica:** —
- **Verificación:** `pnpm -w verify`

### E00-T08 — Guardia de números legales mágicos
- **Objetivo:** script `scripts/check-legal-constants.mjs` integrado en `lint` que falla si aparecen los literales 25, 15, 0.03, 28571.43, 0.13, 0.10, 200 en archivos de `apps/**/src` y `packages/{layout-engine,pdf-renderer}/src` fuera de pruebas y de archivos de parámetros permitidos.
- **Por qué:** ADR-0008; evitar reglas legales en duro.
- **Refs:** ADR-0008, NFR-LEGAL-01
- **Depende de:** E00-T02
- **Skills:** psv-notarial-domain
- **Tamaño:** S · **HUMANO:** no
- **Pasos sugeridos:**
  1. Lista blanca: `packages/domain/src/rules/rule-params.ts`, `packages/calc/src/tariffs/*.json`, `**/*.test.ts`, `**/fixtures/**`.
  2. Detección por expresión regular con contexto (evitar falsos positivos en índices de arreglos documentados con `// not-legal`).
- **Criterios de aceptación:**
  1. Un archivo de prueba en `apps/api/src` con `const x = 28571.43` hace fallar `pnpm -w lint`.
  2. El repo actual pasa.
- **DoD específica:** documentar la excepción `// not-legal: <motivo>` en docs/17.
- **Verificación:** `pnpm -w lint`

### E00-T09 — Andamiaje de Playwright
- **Objetivo:** `e2e/` con Playwright, proyectos desktop-1280/tablet-768/mobile-360, `@axe-core/playwright` y una prueba de humo.
- **Por qué:** E2E y accesibilidad son DoD de épica.
- **Refs:** docs/12
- **Depende de:** E00-T06
- **Skills:** psv-testing
- **Tamaño:** S · **HUMANO:** no
- **Pasos sugeridos:** `webServer` que levanta api + web en modo test; prueba de humo abre la home y corre axe.
- **Criterios de aceptación:**
  1. `pnpm -w e2e` pasa en los tres proyectos.
  2. El reporte de axe no tiene violaciones serious/critical.
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e`

### E00-T10 — Medir el papel protocolo real (puede hacerse en paralelo)
- **Objetivo:** obtener las medidas físicas del papel protocolo vigente y una imagen escaneada de frente y vuelto.
- **Por qué:** sin medidas reales no hay fidelidad (OQ-017, puerta G1). Se hace temprano para que Luis lo resuelva en paralelo mientras Claude avanza.
- **Refs:** OQ-017, OQ-019, spec 06 §4, FR-SHEET-01
- **Depende de:** —
- **Skills:** psv-workflow, psv-notarial-domain
- **Tamaño:** S (para Claude) · **HUMANO:** sí
- **Pasos sugeridos (Claude):**
  1. Crear `fixtures/sheet-profiles/MEDICION-PLANTILLA.md` con instrucciones paso a paso y una tabla para: ancho y alto de hoja; por cada cara: número de renglones, distancia del borde superior a la línea 1, distancia del borde superior a la última línea, margen izquierdo y derecho del área de escritura; ¿la serie/numeración impresa está y dónde?; ¿hay diferencias entre frente y vuelto?; medidas en 3 hojas distintas (tolerancia entre hojas).
  2. Indicar cómo escanear (300 dpi, color, sin recorte automático, regla visible) y dónde guardar: `fixtures/sheet-profiles/scans/frente.png`, `vuelto.png`.
  3. Marcar `BLOCKED-HUMAN` y avisar a Luis; continuar con la siguiente tarea.
- **Pasos (Luis):** medir con regla milimétrica o calibrador 3 hojas reales; llenar la plantilla; escanear.
- **Criterios de aceptación:**
  1. Existe `fixtures/sheet-profiles/MEDICION-<fecha>.md` completo con 3 hojas.
  2. Existen los escaneos de frente y vuelto.
- **DoD específica:** Claude calcula promedios y tolerancias y los anota en el archivo; si la tolerancia entre hojas supera 0.5 mm lo reporta como riesgo en Engram (`domain/papel-protocolo`).
- **Verificación:** revisión de archivos

### E00-T11 — Finales de línea LF estables con `.gitattributes`
- **Objetivo:** `.gitattributes` en la raíz que fuerce LF en todos los archivos de texto, sin importar `core.autocrlf`, y marque como binarios los archivos de imagen, PDF y fuentes.
- **Por qué:** en Windows, git convierte LF→CRLF al hacer checkout (`core.autocrlf=true`), aunque `.editorconfig` pide `lf`. Eso rompería `prettier --check` (E00-T02), los golden files byte a byte (E03-T11, E04-T06) y las huellas sha256 del JSON canónico (principio 2 de CLAUDE.md §4).
- **Refs:** CLAUDE.md §4 (determinismo), docs/06 §10, `.editorconfig`
- **Depende de:** E00-T01
- **Skills:** psv-workflow
- **Tamaño:** S · **HUMANO:** no
- **Pasos sugeridos:**
  1. `.gitattributes` con `* text=auto eol=lf` y reglas `binary` para `*.png`, `*.jpg`, `*.jpeg`, `*.pdf`, `*.ttf`, `*.otf`, `*.woff`, `*.woff2`, `*.ico`.
  2. `git add --renormalize .` y commit separado solo con la normalización.
  3. Comprobar con `git ls-files --eol` que ningún archivo de texto queda con `w/crlf`.
- **Criterios de aceptación:**
  1. Existe `.gitattributes` en la raíz con `* text=auto eol=lf` y las reglas `binary` para imágenes, PDF y fuentes.
  2. En un clon nuevo hecho en Windows con `core.autocrlf=true`, `git ls-files --eol` no muestra ningún archivo de texto con `w/crlf`.
  3. Un archivo `.png` versionado aparece como `-text` en `git ls-files --eol`.
- **DoD específica:** documentar en docs/17 (sección Git) por qué existe `.gitattributes` y que no debe relajarse.
- **Verificación:** `git ls-files --eol` en un clon nuevo
