# Protocolo SV Cloud — Kit de arranque para Claude Code

Este paquete contiene todo lo que Claude Code necesita para construir el MVP de forma semiautomática: metas, PRD, SRS, arquitectura, decisiones (ADR), modelo de datos, especificación del motor de maquetación, reglas notariales, registro legal, cálculos, UX, seguridad, estrategia de pruebas, Definition of Done, backlog detallado por tareas, skills, subagentes y comandos.

## Cómo usarlo (Luis)

1. Descomprime el zip; la carpeta `protocolo-sv-cloud/` es la raíz del repositorio.
2. Inicializa git y la memoria:
   ```bash
   cd protocolo-sv-cloud
   git init && git add . && git commit -m "chore: kit inicial de especificación"
   engram init protocolo-sv-cloud
   gentle-ai skill-registry refresh
   gentle-ai doctor
   ```
3. Abre Claude Code en la carpeta y escribe:
   ```
   /psv-status
   /psv-next
   ```
   `/psv-next` toma la siguiente tarea del backlog, crea o actualiza el documento ODD, implementa con pruebas, verifica la DoD y se detiene solo cuando necesita tu intervención.
4. Las tareas marcadas `HUMANO` requieren algo tuyo (medir hojas reales, imprimir en una impresora física, decidir una pregunta abierta). Claude te dirá exactamente qué necesita.

## Desarrollo

Requisitos: Node 22 (ver `.nvmrc`) y pnpm (versión fijada en `packageManager`; con `corepack enable` se usa la correcta).

```bash
pnpm install                 # instala dependencias de todo el monorepo
pnpm turbo run build         # compila todos los paquetes (turbo)
pnpm -w lint                 # ESLint + límites entre paquetes + Prettier (ver docs/17)
pnpm format                  # aplica Prettier
pnpm dev                     # api (3000) + worker + web (5173); requiere .env y los servicios de Docker
pnpm -w verify               # lint + typecheck + test + test:golden (lo mismo que corre la CI)
pnpm -w e2e                  # Playwright (escritorio, tableta, móvil) + axe; ver docs/17
```

- Monorepo pnpm workspaces + Turborepo (ADR-0004): apps en `apps/*`, paquetes en `packages/*`.
- Configuración TypeScript compartida: `packages/config/tsconfig.base.json` (`@psv/config`).
- TypeScript fijado en 5.9.x: typescript-eslint aún no admite TypeScript 7.
- Antes de `pnpm dev`: `docker compose -f infra/docker/compose.dev.yml up -d` y un `.env` en la raíz (copia de `.env.example` con secretos generados).
- Puertos ocupados: el de la API sale de `API_URL` en `.env`; el de la web se cambia con `PSV_WEB_PORT` (p. ej. `PSV_WEB_PORT=5174 pnpm dev`); los de Docker, en `infra/docker/README.md`. turbo solo pasa a `dev` las variables declaradas en `passThroughEnv` de `turbo.json`.
- Salud de la API: `GET http://localhost:3000/api/v1/health` → `{status, db, redis, s3}` (200 si todo responde, 503 si algo falla).

## Estructura

```
protocolo-sv-cloud/
├── CLAUDE.md                  # instrucciones raíz para Claude Code
├── AGENTS.md                  # puntero para otros agentes
├── README.md
├── .claude/
│   ├── settings.json          # permisos del proyecto
│   ├── commands/              # /psv-next, /psv-status, /psv-verify, /psv-close, /psv-adr, /psv-legal-check, /psv-handoff
│   ├── agents/                # dod-verifier, layout-qa, notarial-reviewer, security-reviewer
│   └── skills/                # psv-* (workflow, dominio, motor, PDF, backend, RLS, frontend, pruebas, letras, cálculos, seguridad, engram)
├── docs/                      # especificación completa (ver docs/00-INDEX.md)
│   ├── adr/                   # decisiones de arquitectura
│   └── references/            # análisis de viabilidad y benchmark del competidor
├── backlog/
│   ├── BACKLOG.md             # épicas y orden
│   ├── STATUS.md              # tablero de avance (lo actualiza Claude)
│   ├── epics/                 # una ficha por épica con todas sus tareas
│   └── templates/             # ODD, tarea, ADR, handoff
├── odd/tasks/                 # documentos ODD por épica (Gentle-AI)
├── prisma/schema.draft.prisma # borrador del esquema (se mueve a apps/api en E05)
└── fixtures/                  # perfiles de hoja, casos de letras, tarifas, plantillas semilla
```

## Requisitos en tu computadora

- Node 22 LTS, pnpm 9+, Docker Desktop o Docker Engine con compose.
- Claude Code con Engram (`engram setup claude-code`) y Gentle-AI configurados.
- Opcional para pruebas de PDF: `poppler-utils` (pdftoppm).

## Importante

- Las plantillas semilla y las razones notariales son **borradores técnicos**: un notario debe revisarlas antes de usarlas con clientes reales.
- Las tarifas del CNR y algunos plazos están marcados `verified: false` hasta confirmarlos (ver `docs/15-OPEN-QUESTIONS.md`).
