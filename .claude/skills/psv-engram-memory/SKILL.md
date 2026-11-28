---
name: psv-engram-memory
description: Convenciones de memoria persistente con Engram para Protocolo SV Cloud (qué guardar, claves de tema estables, formato, resúmenes de sesión, recuperación tras compactación). Úsala al inicio y cierre de cada sesión y cuando tomes una decisión o descubras algo durable.
---

# Memoria con Engram

Proyecto: `protocolo-sv-cloud` (variable `ENGRAM_PROJECT` en `.claude/settings.json`).

## Al iniciar
1. `mem_current_project` → confirmar proyecto.
2. `mem_context` → última sesión.
3. `mem_search` con el ID de la tarea y 2–3 palabras clave antes de decidir algo ya decidido.
4. Antes de confiar en un resultado, `mem_get_observation` para leerlo completo.

## Qué guardar (`mem_save`)
Solo conocimiento durable:
- Decisiones (y su porqué) que no estén ya en un ADR → y si son de arquitectura, propone ADR.
- Descubrimientos técnicos (p. ej., "pdf-lib cambia el orden de objetos si useObjectStreams=true; desactivado para huella estable").
- Bugs no triviales resueltos (causa raíz + prueba que lo cubre).
- Convenciones nuevas acordadas con Luis.
- Respuestas de Luis a preguntas abiertas (además de actualizar `docs/15-OPEN-QUESTIONS.md`).

No guardar: salida de comandos, código completo, datos personales, lo que ya está en los documentos del repo.

## Claves de tema (`topic_key`) estables
| Prefijo | Uso | Ejemplo |
| --- | --- | --- |
| `decision/` | Decisiones | `decision/blank-fill-default` |
| `architecture/` | Áreas técnicas | `architecture/layout-engine`, `architecture/rls` |
| `domain/` | Conocimiento notarial confirmado | `domain/razon-de-salvado` |
| `bug/` | Bugs resueltos | `bug/justify-rounding-drift` |
| `status/` | Estado | `status/backlog`, `status/epics/E03` |
| `odd/` | Reservado a Gentle-AI | `odd/E03-layout-engine/tasks` |

Usa `mem_suggest_topic_key` si dudas; reutiliza la clave para actualizar en vez de duplicar (`mem_update`).

## Formato del contenido
```
What: <qué>
Why: <por qué>
Where: <archivos/paquetes>
Learned: <lección para la próxima vez>
```

## Al cerrar o antes de compactar
`mem_session_summary` con: meta, instrucciones vigentes de Luis, descubrimientos, trabajo completado (IDs), siguientes pasos, archivos relevantes. Tras compactación: `mem_context` antes de continuar.
