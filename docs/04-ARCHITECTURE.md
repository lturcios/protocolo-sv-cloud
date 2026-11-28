# 04 — Arquitectura

## 1. Vista general

```
                 ┌──────────────────────────── apps/web (React + Vite + PWA) ────────────────────────────┐
                 │  Editor TipTap  ──►  @psv/layout-engine  ──►  Vista de hoja (SVG)                       │
                 │                         │                                                              │
                 │                         └──►  @psv/pdf-renderer (solo modo sin conexión)                │
                 └──────────────┬─────────────────────────────────────────────────────────────────────────┘
                                │ HTTPS (REST JSON, cookies HttpOnly)
                 ┌──────────────▼──────────── apps/api (NestJS) ─────────────┐
                 │ auth · tenants · notary · sheets · books · instruments     │
                 │ lines · print · amendments · clients · templates · calc    │
                 │ deadlines · index · audit · export                          │
                 │ Prisma (con contexto de inquilino → RLS)                    │
                 └──────┬──────────────────────┬──────────────────────────────┘
                        │ BullMQ (Redis)        │ SQL
                 ┌──────▼───────┐        ┌──────▼──────────────┐     ┌──────────────────┐
                 │ apps/worker  │        │ PostgreSQL 16 + RLS │     │ S3 / MinIO       │
                 │ render PDF   │───────►│                     │     │ PDFs, imágenes,  │
                 │ alertas      │        └─────────────────────┘     │ exportaciones    │
                 │ export, bkp  │──────────────────────────────────►│ (cifrado)        │
                 └──────────────┘                                    └──────────────────┘
```

Regla de oro: **`@psv/layout-engine` es la única fuente de verdad sobre dónde cae cada carácter.** La web lo usa para pintar; el worker (y la web sin conexión) lo usa para generar el PDF.

## 2. Estructura del monorepo

```
protocolo-sv-cloud/
├── apps/
│   ├── api/                 # NestJS (HTTP)
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   ├── common/      # filtros de error, pipes zod, interceptores, decoradores
│   │   │   ├── prisma/      # PrismaService + extensión de inquilino
│   │   │   ├── auth/  tenants/  notary/  sheets/  books/  instruments/  lines/
│   │   │   ├── print/  amendments/  clients/  templates/  calc/  deadlines/
│   │   │   ├── index-book/  audit/  export/  health/
│   │   └── prisma/          # schema.prisma, migrations/, sql/rls/*.sql, seed.ts
│   ├── worker/              # NestJS standalone + BullMQ processors
│   │   └── src/processors/  # render-pdf, deadline-alerts, export-tenant, backup-verify
│   └── web/                 # React + Vite
│       └── src/
│           ├── app/         # rutas, layout, providers
│           ├── features/    # auth, books, instruments, editor, sheet-view, print, amendments,
│           │                # clients, templates, calc, deadlines, settings
│           ├── components/  # shadcn/ui y compartidos
│           ├── lib/         # api client, query client, formatters
│           └── pwa/         # service worker, cache, offline print
├── packages/
│   ├── domain/              # tipos, enums, zod, reglas puras (folios, plazos, posiciones)
│   ├── layout-engine/       # motor de maquetación (sin DOM)
│   ├── pdf-renderer/        # PDF con pdf-lib + fontkit (Node y navegador)
│   ├── num-letras/          # números y fechas en letras es-SV
│   ├── calc/                # tarifas e impuestos versionados
│   ├── fonts/               # archivos de fuentes OFL + métricas (ADR-0005)
│   ├── api-contract/        # esquemas zod compartidos de requests/responses
│   └── config/              # tsconfig base, eslint, prettier, vitest preset
├── infra/
│   ├── docker/compose.dev.yml      # postgres, redis, minio, mailpit
│   ├── docker/Dockerfile.api|worker|web
│   └── caddy/Caddyfile.example
├── fixtures/                 # perfiles, casos, tarifas, plantillas semilla
├── docs/  backlog/  odd/  .claude/
└── turbo.json  pnpm-workspace.yaml  package.json
```

Nombres de paquetes: `@psv/domain`, `@psv/layout-engine`, `@psv/pdf-renderer`, `@psv/num-letras`, `@psv/calc`, `@psv/fonts`, `@psv/api-contract`, `@psv/config`.

Reglas de dependencia (verificadas con `eslint-plugin-boundaries` o `dependency-cruiser`):
- `domain`, `num-letras`, `calc`, `fonts` no dependen de nada interno.
- `layout-engine` → `domain`, `fonts`.
- `pdf-renderer` → `layout-engine`, `domain`, `fonts`.
- `api-contract` → `domain`.
- `apps/*` pueden usar cualquier paquete; los paquetes **nunca** importan de `apps/*`.
- `layout-engine` no puede importar APIs del DOM ni de Node (`fs`, `path`): las fuentes llegan como `Uint8Array`.

## 3. Flujos principales

### 3.1 Editar y ver la hoja
1. El usuario escribe en TipTap → documento ProseMirror JSON.
2. `resolveVariables(doc, context)` (en `@psv/domain`) sustituye variables y evalúa condicionales → `ResolvedDoc`.
3. `layout(ResolvedDoc, SheetProfile, Typography, StartPosition, BookSheets)` → `LayoutResult` (web, en un Web Worker para no bloquear la UI).
4. `SheetView` pinta cada renglón con `<text>` SVG por palabra en coordenadas en mm (viewBox en mm).
5. Autoguardado: se envía el documento; el API vuelve a maquetar en servidor y guarda renglones `DRAFT` (verificación de paridad: el API compara la huella del `LayoutResult` del cliente con el suyo y registra advertencia si difieren).

### 3.2 Imprimir y congelar
1. `POST /instruments/:id/print-jobs` {caras, printerProfileId, mode: PROTOCOL|TEST}.
2. API valida que las caras estén en `DRAFT` y en orden, encola `render-pdf`.
3. Worker: carga renglones, aplica perfil de impresora, genera PDF, lo guarda cifrado, calcula SHA-256, marca el trabajo `READY`.
4. Web descarga el PDF (URL firmada 10 min) y lo abre.
5. Usuario confirma por cara → `POST /print-jobs/:id/confirm` {side, result: OK|FAILED, reason}.
6. OK: transacción → renglones `FROZEN` + hashes encadenados + estado de hoja + bitácora.

### 3.3 Enmienda
1. Selección en cara congelada → `POST /instruments/:id/amendments`.
2. API calcula posición del parche con el motor (modo `patch`) y la razón con la plantilla DR-051.
3. Trabajo de impresión tipo `PATCH` → PDF solo con el parche.

## 4. Despliegue

- Desarrollo: `docker compose -f infra/docker/compose.dev.yml up -d` (postgres:16, redis:7, minio, mailpit). Apps con `pnpm dev`.
- Producción (piloto): VPS Ubuntu 26 de Luis, todo en Docker, Caddy como proxy inverso con TLS automático. Contenedores: `api`, `worker`, `web` (estático servido por Caddy), `postgres`, `redis`, `minio` (o S3 externo). Respaldo con `restic` a almacenamiento externo.
- Variables de entorno documentadas en `.env.example` (creado en E00-T05).
- Migraciones con `prisma migrate deploy` en el arranque del contenedor `api` (paso separado, no concurrente).

## 5. Dependencias aprobadas

Cualquier otra requiere preguntar a Luis (CLAUDE.md §5).

| Ámbito | Paquetes |
| --- | --- |
| Monorepo | pnpm, turbo, typescript, tsx, eslint, prettier, @typescript-eslint/*, eslint-plugin-boundaries o dependency-cruiser, husky, lint-staged, commitlint |
| Backend | @nestjs/* (core, common, platform-express, config, schedule, throttler), prisma, @prisma/client, zod, nestjs-zod, argon2, otplib, jose, cookie-parser, helmet, pino, nestjs-pino, bullmq, @nestjs/bullmq, ioredis, @aws-sdk/client-s3, @aws-sdk/s3-request-presigner, nodemailer |
| Frontend | react, react-dom, react-router, @tanstack/react-query, zustand, tailwindcss, shadcn/ui (radix), lucide-react, @tiptap/react, @tiptap/starter-kit, @tiptap/extension-underline, react-hook-form, @hookform/resolvers, vite-plugin-pwa, workbox-window, date-fns, date-fns-tz, sonner |
| Motor/PDF | fontkit, pdf-lib, @pdf-lib/fontkit |
| Pruebas | vitest, @vitest/coverage-v8, fast-check, @testing-library/react, @playwright/test, @axe-core/playwright, pixelmatch, pngjs, supertest, testcontainers |
| Utilidades | nanoid, decimal.js (montos) |
| Aprobadas por Luis (2026-11-28) | @prisma/adapter-pg, pg (Prisma 7 exige un driver adapter para PostgreSQL) |
| Implícitas del stack fijo (CLAUDE.md §3) | Configuración base de ESLint: @eslint/js. Peers obligatorios de NestJS: reflect-metadata, rxjs, @nestjs/cli, @nestjs/testing. Vite: vite, @vitejs/plugin-react, @tailwindcss/vite. Dependencias del código de shadcn/ui: class-variance-authority, clsx, tailwind-merge, @radix-ui/react-*. Tipos: @types/node (22), @types/react, @types/react-dom, @types/supertest |

Versiones: Prisma se usa en la línea estable 7.x (la etiqueta `latest` de npm apuntó a una 8.0 *release candidate* el 2026-11-28); TypeScript 5.9.x (ver README §Desarrollo).

## 6. Decisiones (ADR)

Ver `docs/adr/README.md`.
