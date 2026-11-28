---
description: Cierra una tarea ya verificada (commit, STATUS, memoria)
argument-hint: "<ID de tarea>"
---

Precondición: `/psv-verify $ARGUMENTS` devolvió CUMPLE en todos los criterios. Si no lo has ejecutado en esta sesión, ejecútalo primero.

1. `git add` solo de los archivos de la tarea (revisa `git status` y `git diff --stat`; no incluyas archivos ajenos).
2. Commit: `<tipo>(<alcance>): <resumen en inglés> [$ARGUMENTS]`.
3. En `backlog/STATUS.md`: estado `DONE`, fecha (America/El_Salvador), hash corto del commit.
4. En `odd/tasks/<epica>.md`: marca la tarea como completada en `## Tasks` con el commit y agrega la entrada final al `## Log`.
5. Engram: `mem_save` solo si hubo una decisión, un descubrimiento, un bug no trivial o una convención nueva (usa las claves de `psv-engram-memory`).
6. Si era la última tarea de la épica: ejecuta la DoD de épica, lanza `dod-verifier`, y si pasa marca la épica `DONE` y propone a Luis revisar la rama para merge (no hagas merge).
