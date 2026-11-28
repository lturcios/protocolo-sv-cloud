# CLAUDE.md — Protocolo SV Cloud

> Archivo de instrucciones raíz para Claude Code. Léelo completo al iniciar cada sesión.
> Idioma de trabajo con el dueño del producto: **español**. Identificadores de código: **inglés** (ver `docs/17-CONVENTIONS.md`).

## 1. Qué estamos construyendo (en una frase)

Un SaaS web responsive para notarios de El Salvador que redacta instrumentos sobre **papel protocolo con fidelidad exacta pantalla = papel**, lleva el **libro de protocolo vivo** (folio, frente/vuelto, renglón) con **registro inmutable por renglón**, y calcula costos, plazos y documentos auxiliares.

- Dueño del producto y desarrollador principal: **Luis** (LTSOFT Ingeniería Informática, San Miguel).
- Producto previo: Protocolo SV de escritorio (Electron + React + TipTap). Se reutiliza el conocimiento de calibración, no el código de escritorio.
- Competidor de referencia: TestimonIA (ver `docs/references/BENCHMARK-TESTIMONIA.md`).

## 2. Mapa de documentos (orden de lectura)

| Necesito… | Leo… |
| --- | --- |
| Entender el porqué y las metas | `docs/01-GOALS.md` |
| Qué funcionalidades y para quién | `docs/02-PRD.md` |
| Requisitos verificables (FR-/NFR-) | `docs/03-SRS.md` |
| Cómo está armado el sistema | `docs/04-ARCHITECTURE.md` y `docs/adr/` |
| Tablas y campos | `docs/05-DATA-MODEL.md` y `prisma/schema.draft.prisma` |
| El corazón técnico (maquetación) | `docs/06-LAYOUT-ENGINE-SPEC.md` |
| Reglas notariales | `docs/07-DOMAIN-RULES.md` |
| Qué dice la ley y qué tan seguro es | `docs/08-LEGAL-REGISTER.md` |
| Cálculos de costos e impuestos | `docs/09-CALCULATIONS-SPEC.md` |
| Pantallas y flujos | `docs/10-UX-SPEC.md` |
| Seguridad y datos personales | `docs/11-SECURITY-PRIVACY.md` |
| Cómo probar | `docs/12-TEST-STRATEGY.md` |
| Cuándo algo está terminado | `docs/13-DOD.md` |
| Qué sigue | `backlog/STATUS.md` y `backlog/BACKLOG.md` |
| Dudas sin resolver | `docs/15-OPEN-QUESTIONS.md` |
| Vocabulario | `docs/16-GLOSSARY.md` |
| Estilo de código, ramas, commits | `docs/17-CONVENTIONS.md` |

Índice completo: `docs/00-INDEX.md`.

## 3. Stack fijo (no cambiar sin ADR)

- **Monorepo** pnpm workspaces + Turborepo. Node 22 LTS. TypeScript estricto en todo.
- **apps/api**: NestJS + Prisma + PostgreSQL 16 con **Row Level Security** por inquilino.
- **apps/worker**: NestJS standalone con BullMQ + Redis (render PDF, avisos, respaldos).
- **apps/web**: React + Vite + Tailwind + shadcn/ui + TipTap, PWA instalable.
- **packages/layout-engine**: motor de maquetación puro TS, sin DOM, determinista.
- **packages/pdf-renderer**: genera PDF con pdf-lib + fontkit usando la salida del motor.
- **packages/domain**: tipos, enums, esquemas zod y reglas notariales puras.
- **packages/num-letras**: números, montos, fechas, horas y documentos en letras (es-SV).
- **packages/calc**: tarifas e impuestos versionados por fecha de vigencia.
- Infraestructura: Docker; desarrollo con docker compose (postgres, redis, minio); producción en VPS de Luis con Caddy.
- Pruebas: Vitest, fast-check (propiedades), Playwright (e2e), golden files de maquetación y de PDF.

## 4. Principios no negociables

1. **Pantalla = papel.** La vista de hoja y el PDF salen del mismo `LayoutResult`. Nunca se imprime HTML del navegador. (ADR-0001, ADR-0002)
2. **Determinismo.** Misma entrada + misma versión del motor ⇒ misma salida byte a byte. Toda salida de maquetación lleva `engineVersion`.
3. **Renglón impreso = inmutable.** Tras confirmar impresión, los renglones de esa cara se congelan; solo se corrigen con enmiendas registradas.
4. **Aislamiento por inquilino.** Todo dato de negocio lleva `tenantId` y está protegido por RLS. Ninguna consulta evita RLS salvo migraciones. (ADR-0003)
5. **No inventar derecho.** Cualquier regla legal sale de `docs/07-DOMAIN-RULES.md` o `docs/08-LEGAL-REGISTER.md`. Si no está, se registra en `docs/15-OPEN-QUESTIONS.md` y se parametriza; nunca se codifica una suposición como verdad.
6. **Tarifas y plazos parametrizados** con fecha de vigencia y fuente; nada legal en duro.
7. **Datos personales mínimos y protegidos.** DUI, NIT y patrimonio nunca en logs. (docs/11)
8. **Interfaz en español de El Salvador**, clara para un notario que no es técnico.

## 5. Flujo de trabajo semiautomático (obligatorio)

Usa el comando `/psv-next` o sigue estos pasos manualmente. Detalle completo en la skill `psv-workflow`.

1. **Orientarte**: `mem_current_project` → `mem_context` → `mem_search` sobre la tarea (Engram). Ejecuta `node scripts/backlog-check.mjs` (valida el backlog, muestra la siguiente tarea elegible y las tareas HUMANO pendientes) y lee `backlog/STATUS.md`. Las tareas HUMANO elegibles se comunican a Luis de inmediato para que trabaje en paralelo.
2. **Elegir tarea**: la primera con estado `TODO` cuyas dependencias estén `DONE`, en orden de épica. Si tiene la marca `HUMANO`, prepara lo necesario y detente a pedirle a Luis su parte.
3. **Documento de la funcionalidad** (Gentle-AI ODD): si la épica no tiene `odd/tasks/<epica>.md`, créalo con `backlog/templates/ODD-FEATURE-TEMPLATE.md`. Copia **literal** los criterios de aceptación de la tarea como `S#` y la descripción original de la tarea en `L1`.
4. **Cargar skills** indicadas en la tarea (`.claude/skills/psv-*`).
5. **Test-first**: RED observado → GREEN → REFACTOR cuando haya prueba ejecutable determinista.
6. **Verificar** con los comandos de `docs/13-DOD.md` y anota la evidencia en el documento ODD (`## Log`).
7. **Revisión independiente**: para tareas tamaño L o al cerrar una épica, lanza el subagente `dod-verifier` (y `layout-qa` o `notarial-reviewer` si aplica).
8. **Cerrar**: commit convencional en la rama de la épica, actualizar `backlog/STATUS.md`, `mem_save` con lo aprendido, y continuar con la siguiente tarea.

### Cuándo DETENERTE y preguntar a Luis

- Una regla notarial o legal no está documentada o es ambigua.
- Una pregunta abierta de `docs/15-OPEN-QUESTIONS.md` bloquea la tarea.
- La tarea requiere hardware, papel protocolo, impresoras o cuentas reales (marca `HUMANO`).
- Hay que instalar una dependencia que no está en `docs/04-ARCHITECTURE.md §Dependencias aprobadas`.
- Una operación es destructiva o irreversible (borrar datos, reescribir historial git, migraciones con pérdida).
- La DoD no puede cumplirse o fallaste 3 intentos seguidos en el mismo problema.
- Vas a cambiar un principio de la sección 4 o una decisión de un ADR.

Cuando te detengas: deja el estado en `backlog/STATUS.md`, guarda `mem_session_summary` y escribe a Luis una pregunta concreta con opciones.

## 6. Comandos del repositorio (se crean en E00)

```bash
pnpm install
pnpm dev                 # api + worker + web
pnpm -w lint             # eslint en todo el monorepo
pnpm -w typecheck        # tsc --noEmit en todos los paquetes
pnpm -w test             # vitest en todos los paquetes
pnpm -w test:golden      # golden files de maquetación y PDF
pnpm -w e2e              # playwright
pnpm -w verify           # lint + typecheck + test + test:golden (usar antes de cerrar tarea)
pnpm --filter api prisma migrate dev
docker compose -f infra/docker/compose.dev.yml up -d
```

Si un comando aún no existe, la tarea que lo crea está en `backlog/epics/E00-fundaciones.md`.

## 7. Git

- Rama por épica: `feat/E03-layout-engine`. Commits pequeños por unidad de trabajo, formato Conventional Commits en inglés con el ID de tarea: `feat(layout-engine): greedy line breaker [E03-T04]`.
- **Nunca** `git push`, `merge` a `main`, `rebase` de ramas publicadas ni `reset --hard` sin permiso explícito de Luis. Las decisiones de commit final, push y release son de Luis (coherente con RDD de Gentle-AI).

## 8. Memoria (Engram) y Gentle-AI

- Proyecto Engram: `protocolo-sv-cloud` (Luis ejecuta `engram init protocolo-sv-cloud` en la raíz una vez).
- Guarda solo conocimiento durable: decisiones, descubrimientos, bugs resueltos, convenciones. Nunca salida cruda de herramientas ni datos personales.
- Claves de tema estables (ver skill `psv-engram-memory`): `decision/<slug>`, `architecture/<area>`, `domain/<concepto>`, `bug/<slug>`, `status/backlog`.
- Documento ODD de cada épica: `odd/tasks/<epica>.md`; Gentle-AI lo refleja en Engram como `odd/<epica>/tasks`.
- Skills del proyecto en `.claude/skills/`; Luis refresca el registro con `gentle-ai skill-registry refresh`.

## 9. Lo que NO hacer

- No imprimir con `window.print()` ni generar PDF desde HTML/CSS.
- No usar fuentes con licencia propietaria dentro del repositorio (Courier New, Times New Roman, Arial). Usar equivalentes métricos libres (ADR-0005).
- No agregar IA generativa, firma electrónica integrada, DTE, multiusuario ni portal del cliente en el MVP (son V2+; ver `docs/02-PRD.md §Fuera de alcance`).
- No prometer en textos de la interfaz que algo "cumple con la Corte".
- No crear tablas sin `tenantId` ni sin política RLS.
- No dejar `console.log` con datos de clientes.
