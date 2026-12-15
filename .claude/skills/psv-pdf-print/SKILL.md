---
name: psv-pdf-print
description: Generación de PDF con @psv/pdf-renderer (protocolo, prueba en bond, parche, calibración, presupuesto), perfiles de impresora, huellas reproducibles y golden PDF. Úsala en tareas de packages/pdf-renderer, apps/worker render-pdf, diálogo de impresión o calibración.
---

# PDF e impresión

## Principios
- Fuente única de coordenadas: `LayoutResult`/`PatchResult` del motor. El renderer no decide cortes ni posiciones de palabras.
- pdf-lib + `@pdf-lib/fontkit`; incrustar subconjunto (`subset: true`) de las mismas fuentes de `@psv/fonts`.
- Página = tamaño de la hoja (`widthMm`, `heightMm`) en puntos (`mm * 72 / 25.4`). Origen de pdf-lib abajo-izquierda: `yPdf = heightPt - yMm*72/25.4`.
- Transformación del perfil de impresora por cara: `x' = x*scaleX + dx`, `y' = y*scaleY + dy` (en mm, antes de convertir a pt).
- Cada palabra se dibuja con `drawText` en su `xMm`; segmentos de estilo mixto, uno por segmento. Subrayado: línea a `baseline + 0.12*sizeMm`, grosor `0.06*sizeMm`.
- Relleno `DASHES`: calcula `n = floor((toMm - fromMm) / width('-'))`, dibuja `'-'.repeat(n)` alineado a la derecha en `toMm`.

## Reproducibilidad (huella estable)
- `pdfDoc.setCreationDate(fixed)`, `setModificationDate(fixed)`, `setProducer('Protocolo SV Cloud')`, `setCreator('psv-pdf-renderer <version>')`, sin título con fecha.
- Fecha fija = `new Date(0)` o derivada de `inputHash`; ID de documento derivado de `inputHash`.
- `save({ useObjectStreams: false })` para salida estable entre entornos. Verifica que Node y navegador producen el mismo sha256 (prueba en Vitest con entorno `jsdom`/`happy-dom` o Playwright).
- Verificado en E04-T05 (`e2e/tests/pdf-hash.spec.ts`, `pnpm -w e2e -- --grep pdf-hash`): mismo sha256 en Node y Chromium para protocolo, prueba y calibración. El lado Node corre en un proceso `node` aparte (`e2e/fixtures/pdf-hash-node.mjs`) porque el cargador de Playwright rompe la interoperabilidad CommonJS de las dependencias de fontkit; el navegador necesita contexto seguro (`page.goto("/")` en localhost) para `crypto.subtle`. pdf-lib es determinista porque su generador interno lleva semilla fija y las fuentes llevan `customName`.

## Modos
| Modo | Contenido |
| --- | --- |
| `PROTOCOL` | Solo texto y rellenos, sin fondo |
| `TEST` | Fondo de la hoja (imagen) + texto + marca diagonal "PRUEBA – NO ES PROTOCOLO" |
| `PATCH` | Solo los `PatchItem` (texto entrelineado, rayas) |
| `CALIBRATION` | Retícula 10 mm, cruces en esquinas a 15 mm de cada borde, renglones del perfil, instrucciones, regla en mm |
| `DOCUMENT` | Documentos libres (presupuesto, índice, razón de cierre) en tamaño carta |

Modo documento (E04-T07, `src/document.ts`): `renderDocument({ fonts, family?, sizePt? = 11, header?, blocks?, pageLabel? })`. Márgenes `DOCUMENT_MARGIN_MM` (25 mm). Bloques: `heading` (negrita centrada), `paragraph` (`bold?`), `table` (`columns: {title, weight?, align?: LEFT|RIGHT}`, `rows` de strings con tantas celdas como columnas; la fila de títulos se repite en cada página; una fila que no cabe pasa entera a la siguiente y una más alta que la página da RangeError). `header`: renglones arriba de cada página (el primero en negrita) con raya; pie "Página n de N" (o `pageLabel: false`). Todo texto se corta con el motor (`breakParagraph` + `positionLine` LEFT/CENTER, `blankFill: NONE`); RIGHT desplaza el renglón al borde de la celda. `planDocument` da el plan puro (mismo `drawPlan`). `createFontKit` y `wordOps` son el dibujo de palabras compartido con el modo protocolo.

## Calibración por dos puntos (FR-PRN-03)
Datos: desviación observada en P1 (superior izquierda) y P2 (inferior derecha), en mm, positiva hacia derecha/abajo.
Solución exacta (E04-T03, `solveCalibration`): impresora lineal por eje `impreso = α + β·pedido` con `β = 1 + (d2 − d1)/(x2 − x1)` y `α = d1 − (β − 1)·x1`; corrección `scale = 1/β`, `offset = −α/β`. La fórmula lineal `scaleX = 1 - (dx2 - dx1) / (x2 - x1)`, `dx = -dx1 - x1*(scaleX-1)` es solo su aproximación de primer orden y falla hasta ~0.0024 en los extremos del rango (casi 1 mm al borde de la hoja): no usarla. Limitar a rangos de FR-PRN-01 (advertencia `OUT_OF_RANGE`) y redondear a sus pasos al guardar (`stepped`). El perfil se aplica como matriz de la página (`pageMatrix`), así también escala los glifos. Prueba con casos sintéticos.

## Golden PDF
`pdftoppm -r 150 -png in.pdf out` → comparar con `pixelmatch` (threshold 0.1) contra `test/golden/*.png`. Si `pdftoppm` no está instalado, la prueba se marca `skip` con mensaje claro y la DoD exige ejecutarla en CI.

Implementado (E04-T06): 5 casos en `packages/pdf-renderer/test/golden/` (`protocolo`, `prueba`, `calibracion`, `parche-vacio`, `documento`), PNG en `png/` generados con poppler 24.02.0 (la de ubuntu 24.04, igual que la CI; ver `png/POPPLER.txt`). `test:golden` compara (parte de verify y la CI); sin `pdftoppm` los casos aparecen como OMITIDO con el motivo. En Windows sin poppler: `PSV_GOLDEN_DOCKER=1 pnpm --filter @psv/pdf-renderer test:golden` compara con un contenedor ubuntu:24.04 (`psv-poppler:noble`). `CONFIRM_GOLDEN=1 pnpm --filter @psv/pdf-renderer golden:update` reescribe los PNG (con Docker si falta pdftoppm); revisar las imágenes antes de aceptarlas.
