# BACKLOG — Protocolo SV Cloud (MVP)

132 tareas en 16 épicas. El orden de esta tabla es el orden de ejecución; dentro de cada épica, el orden de la ficha. Una tarea es elegible cuando todas sus dependencias están en `DONE` (ver `backlog/STATUS.md`).

Validar el backlog y ver la siguiente tarea: `node scripts/backlog-check.mjs` · Regenerar STATUS conservando estados: `node scripts/backlog-check.mjs --write`.

| Orden | Épica | Ficha | Resultado al cerrar | Tareas |
| --- | --- | --- | --- | --- |
| 1 | E00 · Fundaciones | [E00-fundaciones.md](epics/E00-fundaciones.md) | Monorepo con verify, CI, servicios dev; medición de papel solicitada a Luis | 10 |
| 2 | E01 · Dominio | [E01-dominio.md](epics/E01-dominio.md) | Posiciones, plazos, DUI, errores, documento resuelto, contrato API | 7 |
| 3 | E02 · Letras | [E02-num-letras.md](epics/E02-num-letras.md) | Números, montos, fechas, documentos y folios en letras | 6 |
| 4 | E03 · Motor de maquetación | [E03-motor-maquetacion.md](epics/E03-motor-maquetacion.md) | `@psv/layout-engine` 1.0.0 determinista con golden y propiedades | 13 |
| 5 | E04 · Render PDF | [E04-pdf-renderer.md](epics/E04-pdf-renderer.md) | PDF reproducibles, calibración, CLI de prueba física, **puerta G1** | 9 |
| 6 | E05 · Backend base | [E05-backend-base.md](epics/E05-backend-base.md) | Auth completa, RLS probado, bitácora, archivos cifrados | 11 |
| 7 | E06 · Libros e instrumentos | [E06-libros-instrumentos.md](epics/E06-libros-instrumentos.md) | Perfiles de hoja, libros, panel, instrumentos con renglones DRAFT | 9 |
| 8 | E07 · Web y editor | [E07-web-editor.md](epics/E07-web-editor.md) | App responsive con editor y vista de hoja exacta | 12 |
| 9 | E08 · Impresión | [E08-impresion.md](epics/E08-impresion.md) | Imprimir, confirmar, congelar con huella, integridad | 9 |
| 10 | E09 · Enmiendas | [E09-enmiendas.md](epics/E09-enmiendas.md) | Parches y razón de salvado | 7 |
| 11 | E10 · Clientes | [E10-clientes.md](epics/E10-clientes.md) | Clientes, personerías, comparecientes, generales | 8 |
| 12 | E11 · Plantillas | [E11-plantillas.md](epics/E11-plantillas.md) | Plantillas con variables y condicionales | 7 |
| 13 | E12 · Calculadora | [E12-calculadora.md](epics/E12-calculadora.md) | Presupuesto CNR + ITBR + honorarios + IVA + retención | 6 |
| 14 | E13 · Plazos y cierre | [E13-plazos-cierre.md](epics/E13-plazos-cierre.md) | Alertas, índice, razón de cierre, datos CSJ | 6 |
| 15 | E14 · PWA y operación | [E14-pwa-operacion.md](epics/E14-pwa-operacion.md) | Sin conexión, exportación, respaldo, despliegue, **puerta G2** | 8 |
| 16 | E15 · Piloto | [E15-piloto.md](epics/E15-piloto.md) | Métricas y **puerta G3** | 4 |

## Paralelismo sugerido
- E02 y E12-T01..T03 no dependen del motor: pueden adelantarse si una épica queda bloqueada.
- Las tareas **HUMANO** sin dependencias pendientes se preparan y se comunican a Luis **en cuanto son elegibles**, aunque estén más abajo en el orden (p. ej. E00-T10 desde el primer día).

## V2 (no detallado; se convertirá en épicas tras la puerta G3)
| Épica futura | Contenido | Dependencias de conocimiento |
| --- | --- | --- |
| E20 · Testimonios | Fotos/PDF → recorte → 200 dpi → razón PASÓ ANTE MÍ → PDF | — |
| E21 · Paquete Corte | Escaneo guiado del libro y anexos, control 200 dpi, PDF único listo para firmar | OQ-004 |
| E22 · Firma electrónica | Integración con proveedor acreditado | OQ-005 |
| E23 · Validador notarial | Requisitos del Art. 32, consistencia de nombres/DUI, números sin letras | Reglas validadas con notarios |
| E24 · Facturación DTE | Integración con Facturación SV (LTSOFT) | — |
| E25 · Antilavado | Debida diligencia y señales de alerta | OQ-008 |
| E26 · Despacho multiusuario | Roles ASSISTANT, permisos por libro | — |
| E27 · Portal del cliente y agenda | Citas, documentos, pagos, estado del trámite | — |

## V3
IA asistida (con revisión obligatoria), calibración por foto, gemelo digital completo, notario en el exterior, analítica del despacho.
