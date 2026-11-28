# 02 — PRD (Product Requirements Document) — MVP

Versión: 1.0 · Fecha: 2026-11-27 · Dueño: Luis

## 1. Problema

El notario salvadoreño redacta en Word y luego intenta que el texto caiga exactamente en los renglones preimpresos del papel protocolo. Los errores de posición obligan a repetir hojas numeradas y legalizadas; llevar el control de folio, cara y renglón es manual; las enmiendas y entrelíneas se hacen a mano; los plazos del libro (vigencia de un año, entrega digital en 15 días) se olvidan; y los costos para el cliente (CNR, impuesto de transferencia, honorarios, IVA) se calculan en hojas sueltas. Desde el 1 de diciembre de 2025 además deben entregar el libro digitalizado y firmado electrónicamente a la Corte Suprema de Justicia.

## 2. Personas

### P1 — Notaria con volumen ("Licda. Ana")
- 45 años, despacho propio en cabecera departamental, una asistente.
- 10–40 instrumentos al mes; mayoría compraventas de inmuebles y vehículos, poderes, declaraciones juradas.
- Usa Word con un "machote" por tipo de escritura; imprime en una HP de tinta continua.
- Dolores: hojas perdidas por desfase, rehacer cálculos para cada cliente, recordar el folio y renglón donde quedó.
- Éxito para ella: imprimir a la primera y cotizar al cliente en el momento.

### P2 — Notario nuevo ("Lic. Carlos")
- 29 años, recién autorizado (uno de los ~400 por año), primer libro.
- Inseguro con la estructura de los instrumentos, razones y enmiendas.
- Dolores: no tiene plantillas propias, miedo a sanciones por errores formales.
- Éxito para él: plantillas confiables y un sistema que le avise qué falta.

### P3 — Asistente del despacho ("Karla") — V2
- Prepara borradores y generales; el notario revisa e imprime.

## 3. Alcance del MVP (funcionalidades)

| Código | Funcionalidad | Requisitos SRS | Épica |
| --- | --- | --- | --- |
| F-01 | Cuenta del notario, inicio de sesión seguro, MFA opcional | FR-AUTH-* | E05 |
| F-02 | Perfil del notario (nombre, firma en texto, domicilio, datos para razones) | FR-NOT-* | E05 |
| F-03 | Perfiles de hoja de protocolo (renglones, márgenes, tamaño) | FR-SHEET-* | E06 |
| F-04 | Libros de protocolo: alta, hojas, vigencia, estado | FR-BOOK-* | E06 |
| F-05 | Editor de instrumentos con vista de hoja exacta | FR-EDIT-*, FR-LAY-* | E03, E07 |
| F-06 | Tipografía: fuente, tamaño, negrita, cursiva, subrayado, justificado, relleno de blancos | FR-LAY-* | E03, E07 |
| F-07 | Perfiles de impresora y calibración con hoja de prueba | FR-PRN-* | E04, E08 |
| F-08 | Impresión por cara, confirmación y congelamiento de renglones | FR-PRT-* | E08 |
| F-09 | Registro por renglón con huella encadenada y bitácora | FR-LINE-*, FR-AUD-* | E06, E08 |
| F-10 | Enmiendas, entrelíneas y testados con impresión del parche y razón automática | FR-AMD-* | E09 |
| F-11 | Clientes y comparecientes con generales, edad y conversión a letras | FR-CLI-*, FR-LET-* | E02, E10 |
| F-12 | Plantillas con variables y cláusulas condicionales; guardar documento como plantilla | FR-TPL-* | E11 |
| F-13 | Calculadora CNR + ITBR + honorarios + IVA + retención; presupuesto PDF | FR-CALC-* | E12 |
| F-14 | Plazos y alertas; borrador de razón de cierre e índice del libro | FR-DL-*, FR-IDX-* | E13 |
| F-15 | PWA instalable; reimpresión de una cara sin conexión | FR-PWA-* | E14 |
| F-16 | Respaldo diario cifrado y exportación total | FR-BAK-* | E14 |

## 4. Historias de usuario principales (MVP)

Formato: Como <persona> quiero <acción> para <beneficio>. Criterios detallados en el SRS.

- US-01 (P1) Como notaria quiero registrar mi libro con su número, fecha de autorización y cantidad de hojas para que el sistema controle folios y vigencia.
- US-02 (P1) Como notaria quiero pegar el texto de mi escritura desde Word y verlo acomodado en los renglones reales de la hoja para saber exactamente dónde termina.
- US-03 (P1) Como notaria quiero elegir fuente, tamaño y justificado y que lo que veo sea lo que se imprime.
- US-04 (P1) Como notaria quiero calibrar mi impresora una vez con una hoja de prueba para no desperdiciar papel protocolo.
- US-05 (P1) Como notaria quiero imprimir una cara a la vez y confirmar que salió bien para que el sistema la congele y avance el libro.
- US-06 (P1) Como notaria quiero marcar una palabra sobre la hoja ya impresa como entrelineada, enmendada o testada e imprimir solo esa corrección, con la razón generada antes de las firmas.
- US-07 (P1/P2) Como notario quiero guardar las generales de mis clientes una vez e insertarlas con edad y DUI en letras.
- US-08 (P2) Como notario nuevo quiero partir de plantillas con campos y cláusulas opcionales para no olvidar requisitos.
- US-09 (P1) Como notaria quiero calcular en un minuto los derechos del CNR, el impuesto de transferencia y mis honorarios con IVA para darle un presupuesto al cliente.
- US-10 (P1/P2) Como notario quiero alertas antes de que venza mi libro y del plazo de entrega digital.
- US-11 (P1) Como notaria quiero el borrador de la razón de cierre y el índice del libro generados con los instrumentos registrados.
- US-12 (P1) Como notaria quiero ver en el celular dónde va mi libro y consultar un instrumento.
- US-13 (P1) Como notaria quiero exportar todos mis datos cuando quiera para no quedar atrapada.

## 5. Fuera de alcance del MVP (y por qué)

| Funcionalidad | Fase | Razón |
| --- | --- | --- |
| Testimonios desde fotos/PDF (PASÓ ANTE MÍ) | V2 | Depende de escaneo y recorte de calidad |
| Paquete Corte (PDF del libro a 200 dpi + anexos) | V2 | Falta confirmar aceptación de PDF ensamblados (OQ-004) |
| Firma electrónica integrada | V2+ | API de proveedores no confirmada (OQ-005) |
| Validador notarial (Art. 32) | V2 | Requiere reglas validadas por notarios |
| Facturación DTE (Facturación SV) | V2 | Integración con otro producto de LTSOFT |
| Antilavado (debida diligencia) | V2 | Reglamento nuevo pendiente (OQ-008) |
| Multiusuario, roles, portal del cliente, agenda | V2 | Valor de despacho mediano |
| IA asistida, calibración por foto, gemelo digital completo, notario en el exterior | V3 | Riesgo y prioridad |

## 6. Requisitos de experiencia

- Interfaz en español de El Salvador; tono profesional, cercano, sin jerga técnica.
- Escritorio primero para redactar e imprimir (≥ 1280 px); tableta y celular para consultar, buscar, revisar y reimprimir.
- Accesibilidad: contraste AA, navegación por teclado en el editor, tamaño mínimo de texto 14 px en interfaz.
- Ningún flujo crítico requiere más de 3 clics desde el panel del libro.

## 7. Criterios de lanzamiento del MVP al piloto

1. Todas las épicas E00–E14 en `DONE` según `docs/13-DOD.md` nivel épica.
2. DoD de release cumplida (incluye prueba física en 3 impresoras sobre hoja real — tarea HUMANO).
3. Puertas G1 y G2 de `docs/14-ROADMAP.md` aprobadas.
4. Términos de uso y política de privacidad publicados (revisión legal externa).

## 8. Métricas de producto (instrumentación mínima)

Eventos anónimos por inquilino (sin contenido): `instrument_created`, `layout_rendered` (duración), `print_job_created`, `print_side_confirmed`, `print_side_failed` (motivo), `amendment_printed`, `template_used`, `calc_quote_created`, `deadline_alert_sent`.
