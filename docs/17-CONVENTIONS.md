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

## Documentación
- En español. Cada paquete tiene `README.md` con propósito, API pública, ejemplos y cómo probar.
- Los cambios del motor van en `packages/layout-engine/CHANGELOG.md`.
