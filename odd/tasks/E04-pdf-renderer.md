# E04 · Render PDF y calibración (`@psv/pdf-renderer`)

Documento ODD (Gentle-AI). Ruta: `odd/tasks/E04-pdf-renderer.md` · Espejo Engram: `odd/E04-pdf-renderer/tasks`
Rama: `feat/E04-pdf-renderer` (desde `main` 21462f2) · Ficha: `backlog/epics/E04-pdf-renderer.md` · Runner de pruebas: Vitest vía `pnpm --filter @psv/pdf-renderer test`

## Specs

- S1 [E04-T01] `mmToPt(25.4) = 72`.
- S2 [E04-T01] Un PDF vacío de 216 × 330 mm tiene `MediaBox` = [0 0 612.28 935.43] (±0.01).
- S3 [E04-T01] DoD específica: cobertura ≥ 85%.
- S4 [E04-T02] El texto extraído del PDF (pdf-lib no extrae; usar `pdftotext` si existe o verificar operadores) contiene las palabras en orden.
- S5 [E04-T02] Un renglón con filler DASHES contiene solo guiones completos que no exceden `toMm`.
- S6 [E04-T02] El PDF incrusta solo las fuentes usadas.
- S7 [E04-T03] Con desviaciones sintéticas conocidas, `solveCalibration` recupera dx, dy, scaleX, scaleY con error ≤ 0.01 mm / 0.0001.
- S8 [E04-T03] Valores fuera de rango se limitan y devuelven advertencia.

## Tasks

- [x] E04-T01 · S1–S3 · ruta: packages/pdf-renderer · inline · commit: 1d84586
- [x] E04-T02 · S4–S6 · ruta: packages/pdf-renderer · inline · commit: 964a8f1
- [x] E04-T03 · S7–S8 · ruta: packages/pdf-renderer · inline · commit: f870bb0

## Log

- L1 Objetivo de la épica: generar PDF vectoriales reproducibles a partir del `LayoutResult` (protocolo, prueba, calibración, documento) y validar en papel real la promesa "pantalla = papel" con una prueba de concepto (puerta G1). Requisitos: FR-PRN-01..03, FR-PRT-01..02, NFR-PERF-02, NFR-FID-01, ADR-0002 · Revisión: `layout-qa`.
- L2 2026-11-29 E04-T01 tarea original: "Andamiaje y página en milímetros. Objetivo: paquete con `renderProtocol`, `renderTest`, `renderCalibration`, `renderPatch` (stub), `renderDocument`; utilidades mm↔pt y sistema de coordenadas superior-izquierda."
- L3 2026-11-29 E04-T01 decisiones: pdf-lib 1.17.1 exacto (aprobado en docs/04 §5; `@pdf-lib/fontkit` llega en E04-T02 con las fuentes). `mmToPt`/`ptToMm` (72/25.4) y `pdfPoint(xMm, yMm, alturaMm)` convierten de la esquina superior izquierda del motor a la inferior izquierda del PDF. Metadatos fijos desde ya: Producer "Protocolo SV Cloud", Creator "psv-pdf-renderer <versión>", fechas `new Date(0)`, `PDFDocument.create({updateMetadata:false})` y `save({useObjectStreams:false})`; dos renders dan los mismos bytes (la comparación Node = navegador es E04-T05). Modos: `renderProtocol`/`renderTest` (una página del tamaño de la hoja por cara usada; una en blanco si no hay ninguna), `renderCalibration` (una página), `renderDocument` (carta 215.9 × 279.4 mm), `renderPatch` (stub que rechaza hasta E09). El contenido llega en T02, T04 y T07. Sin APIs de Node en `src` (debe correr también en el navegador).
- L4 2026-11-29 E04-T01 RED: `pnpm --filter @psv/pdf-renderer test` → 10 failed (`mmToPt is not a function`).
- L5 2026-11-29 E04-T01 GREEN: 10 passed, líneas 100 %.
- L6 2026-11-29 E04-T01 VERIFY: `pnpm -w verify` → 30/30. S1 CUMPLE (`mmToPt(25.4) = 72` exacto). S2 CUMPLE (MediaBox de 216 × 330 mm: x 0, y 0, 612.28 × 935.43 ± 0.01, leído con `PDFDocument.load`). S3 CUMPLE (100 % ≥ 85 %).
- L7 2026-11-29 E04-T01 DONE: commit 1d84586.
- L8 2026-11-29 E04-T02 tarea original: "Render de renglones de protocolo. Objetivo: dibujar palabras, segmentos, subrayado y rellenos (`DASHES`, `LINE`) en sus coordenadas, con fuentes incrustadas en subconjunto."
- L9 2026-11-29 E04-T02 riesgos revisados en pdf-lib 1.17.1 antes de diseñar: (1) sin `customName`, el nombre de la fuente lleva un sufijo de un generador interno (`context.addRandomSuffix`) → se pasa un nombre fijo por fuente; (2) `encodeText` usa `font.layout(text, features)` de fontkit, que por defecto aplica sustituciones (liga, ccmp, calt…) → se desactivan y una propiedad comprueba que codificar una palabra da los mismos glifos que codificar letra por letra (así el ancho dibujado = suma de avances que midió el motor). `pdftotext` existe en esta máquina (/mingw64/bin) y la CI instala poppler-utils.
- L10 2026-11-29 E04-T02 decisiones: `planProtocol(input)` arma un plan puro en mm (textos y líneas por cara, en el orden de `sidesUsed`) y `drawProtocolPlan` lo ejecuta con pdf-lib; `renderProtocol`/`renderTest` usan los dos. La entrada ahora pide `fonts: (id) => bytes` (en Node `loadFontBytes`; en el navegador, los archivos de `fontUrl`) y `typography: {family, sizePt}` para la fuente de los guiones. Cada palabra y cada segmento se dibujan en el `xMm` del motor; subrayado a la línea base + 0.12 × tamaño (grosor 0.06 × tamaño); relleno `LINE` a la línea base − 0.25 × tamaño; `DASHES` con `n = ⌊(to − from) / ancho('-')⌋` guiones alineados a la derecha en `toMm`; `leadingFiller` igual; los renglones virtuales no se dibujan. Fuentes con `@pdf-lib/fontkit` 1.1.1 (aprobada), subconjunto, nombre fijo ("LiberationSerif-Bold") y todas las sustituciones apagadas; un carácter sin glifo se dibuja como "?" (igual que lo midió el motor, usando su registro). Solo se incrustan las fuentes que aparecen en el plan. @psv/fonts pasa a dependencias (tipos públicos); los tipos de Node solo en las pruebas.
- L11 2026-11-29 E04-T02 RED: 8 failed (`planProtocol is not a function`, sin fuentes incrustadas). En GREEN la prueba de `pdftotext` se omitía: el `pdftotext` de esta máquina es Xpdf 4.00, que responde a `-v` con código 99; la detección ahora solo lo da por ausente si no se encuentra el programa.
- L12 2026-11-29 E04-T02 GREEN: 21 passed, líneas 98 %. Propiedades: codificar una palabra da los mismos glifos que codificar letra por letra (300 casos con fi/ffl/ffi, acento descompuesto, ñ); el ancho de pdf-lib (`widthOfTextAtSize`) es igual al del motor a menos de 1e-9 mm en Mono, Serif Bold y Sans Italic (300 casos). pdf-lib escribe la tabla `W` como `advanceWidth × 1000 / unitsPerEm` sin redondear.
- L13 2026-11-29 E04-T02 VERIFY: `pnpm -w verify` → 30/30. S4 CUMPLE (`pdftotext -raw -enc UTF-8` sobre el PDF: las palabras salen en el orden del layout; además el plan dibuja cada segmento en sus coordenadas). S5 CUMPLE (solo "-", cantidad máxima que cabe, fin a ≤ 1e-9 de `toMm`). S6 CUMPLE (documento con regular y negrita → solo `/LiberationSerif-Bold` y `/LiberationSerif-Regular` como fuentes Type0).
- L14 2026-11-29 E04-T02 DONE: commit 964a8f1.
- L15 2026-11-29 E04-T03 tarea original: "Perfil de impresora y calibración por dos puntos. Objetivo: aplicar `{dxMm, dyMm, scaleX, scaleY}` por cara y función `solveCalibration(p1, p2, obs1, obs2)`." (FR-PRN-01: desplazamiento ±10 mm paso 0.1, escala 0.950–1.050 paso 0.001; FR-PRN-03.)
- L16 2026-11-29 E04-T03 decisión: la fórmula de la skill (`scaleX = 1 − (dx2 − dx1)/(x2 − x1)`, `dx = −dx1 − x1(scaleX − 1)`) es la linealización de la solución exacta; con escala 1.05 se equivoca en ~0.0024 (casi 1 mm al borde de la hoja), fuera de la tolerancia de S7. Se usa la solución exacta: impresora lineal `impreso = α + β·pedido`, corrección `x' = x·scaleX + dx` con `scaleX = 1/β`, `dx = −α/β`, donde `β = 1 + (obs2 − obs1)/(x2 − x1)` y `α = obs1 − (β − 1)·x1`. El perfil se aplica como matriz de transformación del PDF por cara (también escala los glifos).
- L17 2026-11-29 E04-T03 implementación: `calibration.ts` con `PrinterOffsets`/`PrinterProfile` (misma forma que @psv/api-contract, que el renderer no puede importar), `applyOffsets`, `solveCalibration(p1, p2, obs1, obs2)` → `{offsets (exacto, limitado), stepped (pasos 0.1 mm y 0.001), warnings}` y `pageMatrix(offsets, alturaMm)`. `ProtocolInput.printer` opcional: cada página aplica la corrección de su cara con `q … cm … Q` (sin perfil, o con perfil identidad, la salida no cambia). La skill psv-pdf-print se corrigió con la fórmula exacta.
- L18 2026-11-29 E04-T03 RED: 9 failed (`solveCalibration is not a function`). En GREEN falló la propiedad con escala exactamente 0.95: el cálculo daba 0.9499999999 y emitía una advertencia falsa; se agregó tolerancia de 1e-9 (dentro de ella se ajusta al límite sin aviso).
- L19 2026-11-29 E04-T03 GREEN: 30 passed (líneas 98.5 %); propiedades también con FC_SEED 1, 2 y 3.
- L20 2026-11-29 E04-T03 VERIFY: `pnpm -w verify` → 30/30. S7 CUMPLE (500 perfiles sintéticos al azar en todo el rango, impresora simulada como su inversa exacta, cruces a 15 mm de los bordes: error ≪ 0.01 mm / 0.0001; caso conocido 1.3 / −2.4 / 1.012 / 0.987 recuperado exacto y la impresión corregida cae donde se pidió; prueba de que la fórmula lineal fallaría). S8 CUMPLE (14 / −12 / 1.08 / 0.9 → 10 / −10 / 1.05 / 0.95 con cuatro advertencias `OUT_OF_RANGE` que traen el valor exacto). Además `pageMatrix` lleva cada punto a su posición corregida (500 casos) y el PDF trae una matriz distinta para FRENTE y VUELTO.
- L21 2026-11-29 E04-T03 DONE: commit f870bb0.
