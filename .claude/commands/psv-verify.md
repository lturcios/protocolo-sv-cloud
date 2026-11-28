---
description: Verifica la DoD de una tarea o épica sin cerrar nada
argument-hint: "<ID de tarea o de épica>"
---

Objetivo: comprobar, con evidencia, si `$ARGUMENTS` cumple su Definition of Done.

1. Lee `docs/13-DOD.md` (niveles de tarea, épica y release) y la ficha correspondiente en `backlog/epics/`.
2. Lee el documento ODD de la épica en `odd/tasks/`.
3. Ejecuta `pnpm -w verify` y los comandos de verificación propios de la tarea.
4. Recorre cada criterio de aceptación (`S#`) y devuelve un veredicto por criterio: CUMPLE / NO CUMPLE / NO VERIFICABLE, con la evidencia (prueba, salida, archivo).
5. Si es una épica, lanza el subagente `dod-verifier` para una revisión con contexto limpio y compara su veredicto con el tuyo.
6. No hagas commits ni cambies estados. Entrega el informe en español.
