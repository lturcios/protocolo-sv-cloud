---
name: psv-workflow
description: Ciclo de trabajo semiautomático de Protocolo SV Cloud (elegir tarea del backlog, documento ODD, test-first, verificación DoD, cierre, memoria Engram). Úsala SIEMPRE al empezar o continuar cualquier tarea del proyecto, con /psv-next o cuando Luis pida "sigue", "continúa" o "siguiente tarea".
---

# Flujo de trabajo de Protocolo SV Cloud

## 0. Antes de nada
- Lee `CLAUDE.md` si no lo leíste en esta sesión.
- Engram: `mem_current_project` (debe ser `protocolo-sv-cloud`), `mem_context`, `mem_search "<ID tarea> <título>"`.

## 1. Elegir la tarea
0. Ejecuta `node scripts/backlog-check.mjs`: valida el backlog, muestra la siguiente tarea elegible y las tareas HUMANO pendientes. **Las tareas HUMANO elegibles se preparan y se comunican a Luis de inmediato** (aunque estén más abajo en el orden), para que trabaje en paralelo.
1. Abre `backlog/STATUS.md`. Estados: `TODO`, `IN_PROGRESS`, `BLOCKED`, `BLOCKED-HUMAN`, `DONE`.
2. Si hay una tarea `IN_PROGRESS`, retómala (lee su `## Log` en el ODD).
3. Si no, elige la primera `TODO` en el orden de `backlog/BACKLOG.md` cuyas `Depende de` estén todas `DONE`.
4. Lee la ficha completa en `backlog/epics/<EXX>-*.md`.

## 2. Tareas HUMANO
Si la tarea tiene `HUMANO: sí`:
- Prepara todo lo automatizable (plantillas de medición, scripts, PDF de prueba, instrucciones paso a paso en español).
- Marca `BLOCKED-HUMAN` en STATUS con una línea de lo que falta.
- Escribe a Luis: qué necesitas, en qué formato, dónde dejarlo (ruta exacta). Continúa con la siguiente tarea elegible que no dependa de ella.

## 3. Documento ODD (Gentle-AI)
- Ruta: `odd/tasks/<EXX>-<slug>.md` (uno por épica).
- Si no existe: copia `backlog/templates/ODD-FEATURE-TEMPLATE.md`.
- `## Specs`: agrega `S#` con los criterios de aceptación **literales** de la tarea (prefijo con el ID: `S7 [E03-T04] …`).
- `## Tasks`: una línea por tarea `- [ ] E03-T04 · S7,S8 · ruta: packages/layout-engine · commit: —`.
- `## Log`: `L1` = descripción original de la épica (primera vez); luego una entrada por paso relevante con fecha.
- Engram reflejará el documento como `odd/<epica>/tasks` (lo gestiona Gentle-AI). Si Engram no está disponible, sigue y anótalo en el Log.

## 4. Implementar
- Marca `IN_PROGRESS` en STATUS.
- Carga las skills de la ficha (`Skills:`).
- Test-first: escribe la prueba que falla (RED), ejecútala y anota que falló, implementa (GREEN), refactoriza.
- Si la tarea no admite prueba determinista (p. ej. configuración de Docker), explica la excepción en el Log y define una verificación funcional.
- Mantén el alcance: si descubres trabajo extra, créalo como tarea nueva al final de la épica (`EXX-TNN`, estado TODO) y anótalo; no lo hagas ahora.

## 5. Verificar
- `pnpm -w verify` (o los scripts existentes en la etapa) + comandos de la ficha (`Verificación:`).
- Recorre `docs/13-DOD.md` Nivel 1 y la DoD específica. Anota evidencia por `S#`.
- Tamaño L o última tarea de épica → subagente `dod-verifier`. Si toca motor/PDF → `layout-qa`. Dominio/cálculos → `notarial-reviewer`. Auth/BD/archivos/logs → `security-reviewer`.

## 6. Cerrar
- `git add` selectivo + commit `tipo(alcance): resumen [EXX-TNN]` en la rama `feat/EXX-<slug>` (créala si no existe desde la rama de la épica anterior o `main`).
- STATUS: `DONE · AAAA-MM-DD · <hash>`.
- ODD: `- [x]` en `## Tasks` con commit.
- Engram `mem_save` (solo si aporta): título corto, tipo (`decision`, `discovery`, `bugfix`, `pattern`, `config`), `topic_key` estable, contenido What/Why/Where/Learned.

## 7. Parar y preguntar
Condiciones de `CLAUDE.md §5`. Al parar: STATUS actualizado, `mem_session_summary`, pregunta concreta a Luis con 2–3 opciones y tu recomendación.

## 8. Ritmo
- Con `--loop`, encadena tareas hasta: fin de épica (para que Luis revise), condición de parada, o 3 horas de trabajo continuo (haz `/psv-handoff`).
- Al final de cada épica, resume a Luis en 5 líneas: qué se logró, evidencia clave, riesgos, siguiente épica.
