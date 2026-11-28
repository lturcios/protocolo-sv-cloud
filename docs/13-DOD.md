# 13 — Definition of Done

Tres niveles acumulativos. Una tarea no está terminada si no cumple su nivel **y** la DoD específica de su ficha en `backlog/epics/`.

## Nivel 1 — Tarea

| # | Criterio | Cómo se verifica |
| --- | --- | --- |
| T1 | Todos los criterios de aceptación de la tarea (copiados como `S#` en el ODD) tienen veredicto CUMPLE con evidencia | `## Log` del ODD |
| T2 | Pruebas nuevas escritas antes o junto al código (RED observado registrado cuando aplica) y en verde | Salida del runner |
| T3 | `pnpm -w lint` sin errores ni advertencias nuevas | Salida |
| T4 | `pnpm -w typecheck` sin errores | Salida |
| T5 | `pnpm -w test` en verde; cobertura del paquete tocado ≥ umbral NFR-MAINT-01 | Reporte de cobertura |
| T6 | `pnpm -w test:golden` en verde (si existe en esa etapa) | Salida |
| T7 | Sin `TODO`/`FIXME` nuevos sin referencia a tarea (`TODO(E07-T03): …`) | grep |
| T8 | Sin secretos, sin datos personales reales, sin `console.log` de depuración | grep + revisión |
| T9 | Reglas legales con referencia DR-/LR- y valores inciertos parametrizados | `/psv-legal-check` si la tarea toca dominio |
| T10 | Documentación afectada actualizada (SRS, spec, data model, UX, README del paquete) | diff |
| T11 | Textos visibles en español centralizados en i18n (si toca web) | revisión |
| T12 | Tablas nuevas con `tenant_id` + RLS + prueba de aislamiento (si toca BD) | `rls-coverage.spec.ts` |
| T13 | Commit convencional con ID de tarea, solo archivos de la tarea | `git show --stat` |
| T14 | `backlog/STATUS.md` actualizado (estado, fecha, commit) | diff |
| T15 | Engram: `mem_save` si hubo decisión/descubrimiento/bug no trivial | registro |

Comando de verificación en la etapa inicial (antes de que existan todos los scripts): los que existan; la tarea E00-T07 crea `pnpm -w verify`.

## Nivel 2 — Épica

| # | Criterio |
| --- | --- |
| E1 | Todas las tareas de la épica en DONE |
| E2 | Documento ODD completo con veredicto por `S#` emitido por verificación final |
| E3 | Subagente `dod-verifier` APROBADO; `layout-qa` APROBADO si la épica toca motor/PDF/vista de hoja; `security-reviewer` si toca auth/BD/archivos/logs; `notarial-reviewer` si toca dominio o cálculos |
| E4 | E2E del flujo de la épica (si tiene interfaz) en verde |
| E5 | Responsive verificado en 360/768/1280 px (capturas Playwright adjuntas en `odd/tasks/<epica>-evidence/`) |
| E6 | axe-core sin violaciones serious/critical en pantallas nuevas |
| E7 | Rendimiento dentro de NFR-PERF aplicable (bench adjunto) |
| E8 | Engram: resumen de la épica con clave `status/epics/<epica>` |
| E9 | Rama lista para que Luis revise (no se hace merge automáticamente) |

## Nivel 3 — Release (MVP al piloto)

| # | Criterio | Responsable |
| --- | --- | --- |
| R1 | Épicas E00–E14 en DONE | Claude |
| R2 | Migraciones aplicadas en una base limpia y sobre una copia de staging sin errores | Claude |
| R3 | Simulacro de respaldo y restauración ejecutado y documentado (RPO/RTO) | Claude prepara · Luis ejecuta en VPS |
| R4 | Prueba física en 3 impresoras sobre hoja real: desviación ≤ 0.5 mm | **HUMANO** (Luis) |
| R5 | Perfil de hoja del sistema con `verified: true` | **HUMANO** |
| R6 | Registro legal revisado hace < 90 días | Luis |
| R7 | Política de privacidad y términos revisados por asesor | **HUMANO** |
| R8 | `pnpm audit --prod` sin vulnerabilidades altas | Claude |
| R9 | Monitoreo básico activo (healthchecks, alertas de errores) | Claude |
| R10 | Puertas G1 y G2 aprobadas (`14-ROADMAP.md`) | Luis |
