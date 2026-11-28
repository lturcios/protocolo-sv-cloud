# AGENTS.md

Las instrucciones canónicas para cualquier agente de código (Claude Code, OpenCode, Codex, Cursor u otro) están en **`CLAUDE.md`**. Léelo completo antes de actuar.

Resumen mínimo:
- Flujo: `backlog/STATUS.md` → tarea → documento ODD en `odd/tasks/` → test-first → `pnpm -w verify` → DoD (`docs/13-DOD.md`) → commit local → actualizar STATUS → memoria Engram.
- Skills del proyecto: `.claude/skills/psv-*` (aplican a cualquier agente; son Markdown).
- Nunca hacer push, merge a main ni operaciones destructivas sin permiso de Luis.
- No inventar reglas legales: `docs/07-DOMAIN-RULES.md`, `docs/08-LEGAL-REGISTER.md`, `docs/15-OPEN-QUESTIONS.md`.
