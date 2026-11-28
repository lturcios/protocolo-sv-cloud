# 17 — Convenciones

## Código
- TypeScript `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`.
- ESM en todos los paquetes. Imports con alias de workspace (`@psv/...`); sin rutas relativas que crucen paquetes.
- Nombres: archivos `kebab-case.ts`; clases y tipos `PascalCase`; funciones y variables `camelCase`; constantes `UPPER_SNAKE_CASE`; enums con valores en mayúsculas.
- Funciones puras en `packages/*`; efectos solo en `apps/*`.
- Errores de dominio: clase `DomainError` con `code` estable (`PSV-<AREA>-<NNN>`, p. ej. `PSV-BOOK-001`) y mensaje para el usuario en i18n. Catálogo en `packages/domain/src/errors.ts`.
- Validación: zod en el borde (DTO de API, formularios, archivos JSON de fixtures). Esquemas compartidos en `@psv/api-contract`.
- Fechas: `date-fns` + `date-fns-tz`; nunca `new Date()` directo en lógica: inyectar `Clock`.
- Dinero: `decimal.js`; serializar como string.
- Medidas: milímetros como `number` con 4 decimales en el motor; `Decimal(8,3)` en BD.

## NestJS
- Un módulo por recurso (`books.module.ts`, `books.controller.ts`, `books.service.ts`, `books.repository.ts`, `dto/`).
- Controladores delgados; lógica en servicios; acceso a datos en repositorios que reciben el cliente Prisma con contexto de inquilino.
- Guard global de autenticación; decorador `@CurrentTenant()` y `@CurrentUser()`.
- Respuestas de error: `{ error: { code, message, details? } }`.
- Inyección **explícita** en constructores: `constructor(@Inject(HealthService) private readonly health: HealthService)`. Vitest compila con esbuild, que no emite la metadata de tipos de los decoradores, y sin `@Inject` la inyección por tipo falla en las pruebas.
- Imports relativos con extensión `.js` (ESM + NodeNext). En `apps/web` (Vite, resolución Bundler) los imports van sin extensión y con el alias `@/`.
- Variables de entorno: cada app valida su esquema con `loadEnv` (`@psv/config/env`) al arrancar. Fuera de producción, `main.ts` carga el `.env` de la raíz con `process.loadEnvFile`; las variables que ya existen en el entorno tienen prioridad. Con `NODE_ENV=production` nunca se lee un archivo.
- Prisma: `prisma generate` es la tarea de turbo `generate`, de la que dependen `build`, `dev`, `typecheck` y `test`. No se encadena dentro de los scripts: en paralelo choca en Windows (EPERM al renombrar el binario del motor). Si corres un script de `apps/api` fuera de turbo en un clon nuevo, ejecuta antes `pnpm --filter @psv/api generate`.

## React
- Por funcionalidad en `src/features/<feature>/` con `api.ts` (React Query), `components/`, `hooks/`, `routes.tsx`.
- Estado de servidor: React Query; estado de UI local: `useState`/zustand por feature.
- Formularios: react-hook-form + zod.
- Componentes shadcn en `src/components/ui/` sin modificar su API pública.

## Git
- Ramas: `feat/E03-layout-engine`, `fix/<slug>`, `chore/<slug>`.
- Commits Conventional Commits en inglés con ID: `feat(api): create protocol book endpoint [E06-T03]`.
- Un commit por unidad de trabajo coherente; no mezclar refactor con funcionalidad.
- Tipos permitidos: feat, fix, refactor, test, docs, chore, perf, build, ci.
- Finales de línea: `.gitattributes` fuerza LF (`* text=auto eol=lf`) en todos los archivos de texto, sin importar el `core.autocrlf` de cada máquina, y marca como `binary` las imágenes, los PDF y las fuentes. Existe porque los golden files, las huellas sha256 del JSON canónico y `prettier --check` exigen bytes idénticos en Windows, Linux y CI. **No debe relajarse**: un archivo nuevo de tipo binario se agrega a la lista `binary` en vez de quitar la regla general.
- Ganchos (husky): `pre-commit` ejecuta lint-staged (ESLint `--fix` + Prettier sobre los archivos preparados); `commit-msg` ejecuta commitlint, que exige Conventional Commits con uno de los tipos permitidos y el ID de tarea al final del encabezado (`[EXX-TNN]`). Solo `chore(release): …` está exento.
- **Saltarse los ganchos (solo emergencias)**: `git commit --no-verify` (o `-n`) omite `pre-commit` y `commit-msg`; `HUSKY=0 git commit …` desactiva husky en ese comando. No se usa en el flujo normal. Si se usa, el siguiente paso es corregir el mensaje o el formato y dejar constancia en el `## Log` del documento ODD de la épica.

## Calidad (lint y formato)
- `pnpm -w lint` revisa todo el monorepo desde la raíz: ESLint (config compartida en `@psv/config/eslint`, typescript-eslint `strict` + `stylistic`), dependency-cruiser (`.dependency-cruiser.cjs`, reglas de dependencia de docs/04 §2) y `prettier --check`.
- Restricciones por área: `packages/layout-engine` no puede usar `document`, `window`, `Buffer`, `process` ni importar `fs`/`path` (ADR-0001); `apps/web/src/features/sheet-view` no puede usar `measureText` ni `getBoundingClientRect` (ADR-0001); `apps/web/src/features/**/*.tsx` no puede tener texto JSX literal fuera de pruebas (ADR-0007).
- Prettier (`printWidth` 100, comillas simples, `trailingComma: all`) formatea código y configuración. Ignora a propósito los `*.md` (especificación escrita a mano), `.claude/` y `fixtures/` (datos de prueba cuyos bytes no deben cambiar). `pnpm format` aplica el formato.
- Guardia de números legales (ADR-0008, NFR-LEGAL-01): `pnpm -w lint` ejecuta `scripts/check-legal-constants.mjs`, que falla si aparecen como literal numérico los valores 25, 15, 0.03, 28571.43, 0.13, 0.10 o 200 en `apps/*/src` o `packages/{layout-engine,pdf-renderer}/src`. Compara por valor (`0.1`, `0.10` y `2.5e1` cuentan) e ignora comentarios, textos y pruebas (`*.test.*`, `*.spec.*`, `*.e2e-spec.*`, `fixtures/`). Los valores legales van en `packages/domain/src/rules/rule-params.ts` o `packages/calc/src/tariffs/*.json`.
- Excepción `// not-legal: <motivo>`: cuando el número no es legal (p. ej. el código HTTP 200), se justifica en la misma línea o en la anterior. El motivo es obligatorio: `// not-legal:` sin texto no exime. Ejemplo: `res.status(200); // not-legal: HTTP OK status`.
- Solo los archivos de configuración de herramientas de un paquete (`*.config.ts`, p. ej. `vitest.config.ts`) pueden importar `@psv/config`; el código de `src/` de los paquetes no.

## Verificación y CI
- `pnpm -w verify` = `turbo run lint typecheck test test:golden` (ADR-0004). Es el comando de la DoD y el mismo que corre `.github/workflows/ci.yml`.
- Cuidado: `verify` también es un comando propio de pnpm. Si el script `verify` desapareciera de `package.json`, `pnpm -w verify` respondería "VERIFY is off." con exit 0 sin verificar nada. No borres ni renombres el script.
- La CI corre `pnpm audit --prod --audit-level high` (docs/11) y falla ante una vulnerabilidad alta o crítica. Si el arreglo todavía no llegó a la dependencia directa, se fuerza la versión corregida con `overrides` en `pnpm-workspace.yaml`, con comentario (advisory, motivo, fecha y quién lo aprobó), y se quita cuando la dependencia publique la corrección. Vigente: `effect ^3.22.1` (GHSA-7589-6fvf-x4pw, vía Prisma 7.10.1).
- La CI fija cada acción de GitHub por SHA completo (comentario con la versión). Para actualizar una: busca el SHA del commit del tag nuevo (`gh api repos/<dueño>/<repo>/git/ref/tags/<tag>`; si el tag es anotado, desreferéncialo), reemplázalo y valida con `MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W):/repo" -w /repo rhysd/actionlint:1.7.12` (en Linux/macOS, `-v "$PWD:/repo"`).

## Pruebas (Vitest)
- Cada paquete con pruebas tiene `vitest.config.ts` con el preset compartido y su umbral de cobertura de líneas de NFR-MAINT-01:
  ```ts
  import { definePsvVitestConfig } from '@psv/config/vitest';
  export default definePsvVitestConfig({ coverageLines: 95 });
  ```
- Script del paquete: `"test": "vitest run"`. La cobertura (v8, reportes `text` y `json-summary`) corre siempre, así que `pnpm -w test` falla si un paquete baja de su umbral. El preset exige `coverageLines`.
- Un paquete agrega el script `test` solo cuando ya tiene pruebas; Vitest falla si no encuentra ninguna.

## Pruebas E2E (Playwright)
- Paquete `e2e/` (`@psv/e2e`): `pnpm -w e2e` compila api y web (turbo `^build`) y corre Playwright en los proyectos `desktop-1280`, `tablet-768` y `mobile-360` (docs/12).
- Playwright levanta los servidores en modo test: la API compilada con su propio entorno de prueba (`e2e/e2e.env.ts`, sin leer `.env`) en el puerto 3001, y la web con `vite preview` en el 4173. Se cambian con `E2E_API_PORT` / `E2E_WEB_PORT`, y la base de datos con `E2E_DATABASE_URL` (p. ej. si Postgres local está en 5433). Para la API se espera a que el puerto esté abierto (no a `/health`, que puede dar 503 si faltan servicios).
- Accesibilidad: `@axe-core/playwright` con etiquetas WCAG 2.1 A/AA; cualquier violación `serious` o `critical` hace fallar la prueba.
- Primera vez en una máquina: `pnpm --filter @psv/e2e exec playwright install chromium`.

## Documentación
- En español. Cada paquete tiene `README.md` con propósito, API pública, ejemplos y cómo probar.
- Los cambios del motor van en `packages/layout-engine/CHANGELOG.md`.
