# 15 — Preguntas abiertas (OQ)

Regla: mientras una OQ esté abierta, el código usa el **valor por defecto** indicado, parametrizado y marcado `verified:false`. Una OQ solo bloquea las tareas listadas en "Bloquea".
Política de Luis: consultar a notarios **solo** si no hay forma de decidir con fuentes confiables; agrupar preguntas para no molestar varias veces.

| ID | Pregunta | Valor por defecto | Cómo resolver | Bloquea | Estado |
| --- | --- | --- | --- | --- | --- |
| OQ-001 | ¿El último día para autorizar instrumentos es el día anterior al aniversario de la autorización o el mismo día del aniversario? | Día anterior al aniversario. Subpunto: para un libro autorizado un 29 de febrero, el aniversario se toma el 28 de febrero (fecha más temprana) y no el 1 de marzo | Texto del Art. 18 / consulta a notario | Nada (parametrizado) | Abierta |
| OQ-002 | ¿Relleno de blancos con guiones, con línea, o ambos según preferencia? ¿Se rellena también en títulos centrados? | Guiones; títulos simétricos | Mostrar a 2 notarios una hoja impresa con cada opción | E03 no; E07 UX menor | Abierta |
| OQ-003 | ¿Cómo se ejecuta físicamente una "enmienda" (sobrescritura, testado + corrección, corrección entre líneas)? ¿Redacción aceptada de la razón de salvado? | Testado del original + corrección entrelineada; razón DR-051 | Consulta a notario con ejemplos | E09-T06 (decisión final, HUMANO), no el resto | Abierta |
| OQ-004 | ¿La Sección del Notariado acepta PDF del libro ensamblado por software (no solo escáner)? ¿Tamaño máximo por archivo? | — | Fuente oficial o consulta escrita (V2) | V2 Paquete Corte | Diferida a V2 |
| OQ-005 | ¿Existe API o firma remota en algún proveedor acreditado (BCR, Uanataca u otro)? ¿Qué es exactamente la "Plataforma UKC" que usan los notarios? | Sin integración; el notario firma fuera | Luis investiga con notarios y proveedores | V2 firma | Abierta |
| OQ-006 | Campos exactos del índice electrónico de la CSJ (EEUA / Notariado Móvil) | Número, fecha, tipo, otorgantes, folios | Captura de pantalla del formulario por un notario | E13-T05 | Abierta |
| OQ-007 | Los 15 días de entrega digital ¿son calendario o hábiles? | Calendario (más conservador) | Texto del decreto / consulta | Nada (parametrizado) | Abierta |
| OQ-008 | Umbrales y formularios antilavado para notarios bajo el DL 426 | — | Esperar reglamento | V2 antilavado | Diferida a V2 |
| OQ-009 | ¿Hay ventana adicional de 15 días tras la vigencia para extender testimonios (Art. 43)? | 15 días (según competidor) | Texto del Art. 43 | Nada (parametrizado) | Abierta |
| OQ-010 | ¿Cómo se trata una hoja inutilizada (razón en la propia hoja, mención en el cierre, se entrega igual)? | Se registra con motivo y se menciona en el borrador de cierre | Consulta a notario | E13-T04 (texto) | Abierta |
| OQ-011 | Contenido exacto de la razón de cierre (Art. 21) | Plantilla editable con: número de libro, folios utilizados, número de instrumentos, hojas inutilizadas, lugar y fecha | Texto del Art. 21 + ejemplo real | E13-T04 | Abierta |
| OQ-012 | Redacción habitual de la razón de un instrumento suspendido | Plantilla editable vacía con variables | Ejemplo real | E06-T09 (texto) | Abierta |
| OQ-013 | Actos gravados con ITBR y exenciones (donaciones entre parientes, etc.) | Solo compraventa verificada; donación `verified:false` | Ley del ITBR | E12 parcial | Abierta |
| OQ-014 | Presentación de IVA y retención en el presupuesto (quién paga, cuándo aplica) | Ver doc 09 §6 | Contador | E12-T05 (texto) | Abierta |
| OQ-015 | Conservación de datos de clientes vinculados a instrumentos frente a derecho de supresión | Anonimizar ficha, conservar snapshot | Asesor en datos | E10-T07 | Abierta |
| OQ-016 | País de alojamiento de los VPS y régimen de transferencia internacional | — | Luis confirma proveedor; asesor | Release R7 | Abierta |
| OQ-017 | Medidas reales del papel protocolo vigente (tamaño, renglones por cara, márgenes, interlineado; ¿iguales frente y vuelto?) | Valores provisionales en `fixtures/sheet-profiles/` | Medición con hojas reales (Luis) | E00-T10 (medición), E06-T01 (incorporación), E04-T09, puerta G1 | Abierta |
| OQ-018 | Tabla oficial de tarifas del CNR por acto | Tabla provisional `verified:false` | Ley de tarifas / sitio CNR | E12 verificación | Abierta |
| OQ-019 | ¿La numeración (serie) impresa en el papel protocolo debe registrarse por hoja? | Opcional por hoja | Observación de hojas reales | Nada | Abierta |
| OQ-020 | Formato preferido de generales y letras por los notarios de prueba (mayúsculas, "con 50/100" vs palabras) | DR-061, DR-071 FRACTION | Muestra a notarios | Nada (configurable) | Abierta |
| OQ-021 | Cuando cambia un parámetro de plazo (`system_rule_params`), ¿se aplica a los libros ya autorizados o solo a los autorizados desde su vigencia? | Se aplica la configuración vigente hoy a todos los libros (`computeBookDeadlines` resuelve los parámetros con la fecha actual de El Salvador) | Texto de la reforma que cambie el plazo / consulta | Nada (parametrizado) | Abierta |
| OQ-022 | Si el último día de un plazo en días calendario (entrega digital, testimonios) cae en sábado, domingo o feriado, ¿se corre al siguiente día hábil? | No se corre (fecha más temprana, conservador) | Texto del decreto / consulta | Nada | Abierta |
| OQ-023 | ¿Desde qué fecha rigen la entrega digital en 15 días (DL 555/2022, obligatoria desde el 01/12/2025 según LR-006) y los 200 dpi (Acuerdo 7-P)? ¿Qué se muestra para libros cuyo plazo venció antes? | Se calcula para todos los libros, sin fecha de inicio (los valores por defecto no tienen `effectiveFrom`) | Texto oficial del decreto y del acuerdo | Nada (parametrizado); revisar antes de E13 | Abierta |
| OQ-024 | Si el libro se agota antes del año, ¿el notario sigue extendiendo testimonios hasta el fin de vigencia (más la ventana extra) o la facultad termina con el agotamiento o la entrega? | Hasta el fin de vigencia más `testimonyWindow.extraDays`; no depende del agotamiento | Texto del Art. 43 / consulta | Nada (parametrizado) | Abierta |
| OQ-025 | El plazo de entrega digital de 15 días, ¿excluye el día del agotamiento o vencimiento? ¿"Vencimiento" es el último día para autorizar o el aniversario? | Excluye ese día (vence el día 15 siguiente) y se cuenta desde el último día para autorizar | Texto del decreto / consulta | Nada | Abierta |

Cuando una OQ se resuelve: actualizar la regla DR-/LR-, cambiar `verified` a `true` en el parámetro correspondiente, registrar la fuente, marcar la OQ como `Resuelta (fecha, fuente)` y guardar en Engram `decision/oq-XXX`.
