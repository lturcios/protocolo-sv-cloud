---
description: Toma la siguiente tarea del backlog y la ejecuta de punta a punta (ODD + test-first + DoD)
argument-hint: "[ID de tarea opcional, p. ej. E03-T04] [--loop para encadenar tareas]"
---

Ejecuta el ciclo de trabajo de Protocolo SV Cloud. Carga primero la skill `psv-workflow` y síguela al pie de la letra.

Argumentos recibidos: `$ARGUMENTS`

1. Orientación
   - Engram: `mem_current_project`, `mem_context`, y `mem_search` con el ID y el título de la tarea.
   - Lee `backlog/STATUS.md`. Si se pasó un ID, usa esa tarea; si no, elige la primera `TODO` con todas sus dependencias en `DONE`, en el orden de `backlog/BACKLOG.md`.
   - Abre la ficha de la épica en `backlog/epics/` y lee la tarea completa.
2. Si la tarea tiene la marca `HUMANO`: prepara todo lo que puedas (instrucciones, scripts, formularios de medición), cambia su estado a `BLOCKED-HUMAN` en STATUS y escribe a Luis exactamente qué necesitas. Detente.
3. Documento ODD: crea o actualiza `odd/tasks/<id-epica>.md` desde `backlog/templates/ODD-FEATURE-TEMPLATE.md`. Copia literal los criterios de aceptación como `S#` y la tarea original en el `## Log` como `L1` (si es la primera tarea de la épica) o como una nueva entrada.
4. Marca la tarea `IN_PROGRESS` en `backlog/STATUS.md`.
5. Carga las skills listadas en la tarea. Lee los documentos referenciados (FR-, NFR-, ADR, docs).
6. Implementa con test-first (RED → GREEN → REFACTOR). Registra el runner usado en el documento ODD.
7. Ejecuta `pnpm -w verify` (o los comandos que existan en esa etapa) y los comandos específicos de la tarea. Pega el resumen de evidencia en `## Log`.
8. Revisa la DoD de tarea en `docs/13-DOD.md` más la DoD específica de la ficha. Si la tarea es tamaño L o cierra la épica, lanza el subagente `dod-verifier` con la ruta del documento ODD y el ID.
9. Si todo pasa: commit convencional con el ID, estado `DONE` en STATUS con fecha y hash corto, `mem_save` de decisiones o descubrimientos (no de lo obvio).
10. Si se pasó `--loop`, vuelve al paso 1 con la siguiente tarea. Detente ante cualquier condición de parada de `CLAUDE.md §5`.

Al terminar, responde a Luis en español con: tarea(s) completada(s), evidencia breve, siguiente tarea propuesta y cualquier bloqueo.
