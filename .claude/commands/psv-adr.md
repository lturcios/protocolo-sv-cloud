---
description: Redacta un ADR nuevo para una decisión de arquitectura
argument-hint: "<título corto de la decisión>"
---

1. Busca el siguiente número libre en `docs/adr/` (formato `NNNN-slug.md`).
2. Usa `backlog/templates/ADR-TEMPLATE.md`. Título: `$ARGUMENTS`.
3. Rellena contexto, opciones consideradas (mínimo 2), decisión, consecuencias y cómo se verifica.
4. Estado inicial: `Propuesto`. Pide a Luis que lo apruebe antes de implementar si contradice un ADR existente o un principio de `CLAUDE.md §4`.
5. Agrega el ADR a la tabla de `docs/adr/README.md` y guarda en Engram con clave `decision/<slug>`.
