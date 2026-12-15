# E04 · Render PDF y calibración (`@psv/pdf-renderer`)

**Objetivo de la épica:** generar PDF vectoriales reproducibles a partir del `LayoutResult` (protocolo, prueba, calibración, documento) y validar en papel real la promesa "pantalla = papel" con una prueba de concepto (puerta G1).
**Rama:** `feat/E04-pdf-renderer` · **Requisitos:** FR-PRN-01..03, FR-PRT-01..02, NFR-PERF-02, NFR-FID-01, ADR-0002 · **Revisión:** `layout-qa`.

---

### E04-T01 — Andamiaje y página en milímetros
- **Objetivo:** paquete con `renderProtocol`, `renderTest`, `renderCalibration`, `renderPatch` (stub), `renderDocument`; utilidades mm↔pt y sistema de coordenadas superior-izquierda.
- **Por qué:** base del render (skill psv-pdf-print).
- **Refs:** ADR-0002, skill psv-pdf-print
- **Depende de:** E03-T09
- **Skills:** psv-pdf-print
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. `mmToPt(25.4) = 72`.
  2. Un PDF vacío de 216 × 330 mm tiene `MediaBox` = [0 0 612.28 935.43] (±0.01).
- **DoD específica:** cobertura ≥ 85%.
- **Verificación:** `pnpm --filter @psv/pdf-renderer test`

### E04-T02 — Render de renglones de protocolo
- **Objetivo:** dibujar palabras, segmentos, subrayado y rellenos (`DASHES`, `LINE`) en sus coordenadas, con fuentes incrustadas en subconjunto.
- **Por qué:** FR-PRT-01.
- **Refs:** skill psv-pdf-print §Principios, spec 06 §6.4
- **Depende de:** E04-T01, E03-T02
- **Skills:** psv-pdf-print
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. El texto extraído del PDF (pdf-lib no extrae; usar `pdftotext` si existe o verificar operadores) contiene las palabras en orden.
  2. Un renglón con filler DASHES contiene solo guiones completos que no exceden `toMm`.
  3. El PDF incrusta solo las fuentes usadas.
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/pdf-renderer test`

### E04-T03 — Perfil de impresora y calibración por dos puntos
- **Objetivo:** aplicar `{dxMm, dyMm, scaleX, scaleY}` por cara y función `solveCalibration(p1, p2, obs1, obs2)`.
- **Por qué:** FR-PRN-01, FR-PRN-03.
- **Refs:** skill psv-pdf-print §Calibración
- **Depende de:** E04-T02
- **Skills:** psv-pdf-print
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Con desviaciones sintéticas conocidas, `solveCalibration` recupera dx, dy, scaleX, scaleY con error ≤ 0.01 mm / 0.0001.
  2. Valores fuera de rango se limitan y devuelven advertencia.
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/pdf-renderer test`

### E04-T04 — Modos prueba y calibración
- **Objetivo:** `renderTest` (fondo + marca "PRUEBA – NO ES PROTOCOLO") y `renderCalibration` (retícula 10 mm, cruces, renglones del perfil, regla, instrucciones en español).
- **Por qué:** FR-PRN-02, FR-PRT-02; evitar desperdiciar papel protocolo.
- **Refs:** skill psv-pdf-print §Modos, docs/10 P-08
- **Depende de:** E04-T03
- **Skills:** psv-pdf-print
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. La hoja de calibración incluye el texto "Imprimir al 100%, sin ajustar a página, sin márgenes adicionales".
  2. Las cruces están a 15 mm de cada borde (verificado por coordenadas en la prueba).
  3. `renderTest` incluye la imagen de fondo (si se provee) y la marca diagonal.
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/pdf-renderer test`

### E04-T05 — Huella reproducible Node = navegador
- **Objetivo:** metadatos fijos y salida estable; prueba que compara sha256 en Node y en navegador (Playwright o vitest browser mode).
- **Por qué:** FR-PWA-02 CA1; trazabilidad de impresiones (FR-PRT-04).
- **Refs:** skill psv-pdf-print §Reproducibilidad
- **Depende de:** E04-T02
- **Skills:** psv-pdf-print, psv-testing
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Dos renders de la misma entrada en Node producen el mismo sha256.
  2. El render en navegador produce el mismo sha256 que en Node.
- **DoD específica:** si no se logra igualdad byte a byte, documentar la causa y proponer ADR (no forzar).
- **Verificación:** `pnpm --filter @psv/pdf-renderer test && pnpm -w e2e --grep pdf-hash` (con turbo, los argumentos van tras `--`: `pnpm -w e2e -- --grep pdf-hash`; nota E04-T05)

### E04-T06 — Golden PDF rasterizado
- **Objetivo:** pruebas `test:golden` con `pdftoppm -r 150` + pixelmatch para 5 casos (protocolo, prueba, calibración, parche vacío, documento).
- **Por qué:** detectar regresiones visuales (docs/12).
- **Refs:** docs/12, NFR-FID-02
- **Depende de:** E04-T04
- **Skills:** psv-pdf-print, psv-testing
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Los 5 casos pasan con 0 píxeles distintos (threshold 0.1).
  2. Sin `pdftoppm` instalado la prueba se omite con mensaje explícito (y CI la ejecuta).
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/pdf-renderer test:golden`

### E04-T07 — Modo documento (carta)
- **Objetivo:** `renderDocument` para presupuestos, índice y razones: tamaño carta, márgenes 25 mm, encabezado, tablas simples, paginado.
- **Por qué:** FR-CALC-03, FR-IDX-01/02.
- **Refs:** docs/09 §Presupuesto PDF
- **Depende de:** E04-T02
- **Skills:** psv-pdf-print
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Una tabla de 60 filas pagina en 2+ páginas con encabezado repetido.
  2. Texto largo se ajusta al ancho (usa el motor en modo LEFT sin relleno).
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/pdf-renderer test`

### E04-T08 — CLI de prueba física
- **Objetivo:** `pnpm psv:physical-test --profile <sheet.json> --printer <printer.json> --out out/` que genera hoja de calibración, prueba en bond y PDF de protocolo del instrumento `fixtures/physical-test/instrumento-prueba.json`.
- **Por qué:** permitir la puerta G1 antes de tener API y web.
- **Refs:** docs/12 §Protocolo de prueba física, docs/14 G1
- **Depende de:** E04-T04
- **Skills:** psv-pdf-print
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. El comando genera 3 PDF con nombres claros y un `LEEME.txt` con instrucciones en español.
  2. Funciona sin base de datos.
- **DoD específica:** —
- **Verificación:** ejecución documentada en el Log

### E04-T09 — Prueba física en impresoras reales (Puerta G1)
- **Objetivo:** Luis imprime con la CLI en 3 impresoras sobre hojas reales y registra desviaciones.
- **Por qué:** validar NFR-FID-01 antes de construir el resto (G1).
- **Refs:** docs/12 §Protocolo de prueba física, NFR-FID-01, OQ-017
- **Depende de:** E04-T08, E00-T10
- **Skills:** psv-workflow
- **Tamaño:** S (para Claude) · **HUMANO:** sí
- **Pasos sugeridos:** Claude prepara `fixtures/physical-test/resultados-PLANTILLA.md` con tabla de 5 puntos × cara × impresora; Luis la llena.
- **Criterios de aceptación:**
  1. Existe `fixtures/physical-test/resultados-<fecha>.md` con mediciones de 3 impresoras.
  2. Todas las desviaciones tras calibrar ≤ 0.5 mm, o se abre una tarea de corrección con el análisis.
- **DoD específica:** decisión G1 registrada en Engram `decision/gate-g1`.
- **Verificación:** revisión del archivo de resultados

### E04-T10 — Relleno simétrico del título centrado
- **Objetivo:** alinear el relleno izquierdo del renglón centrado a `fromMm` (espejo del derecho) y precisar en docs/06 §6.4 y §6.7 cómo se alinea cada relleno y cómo se subraya entre palabras.
- **Por qué:** revisión `layout-qa` de E04 (SF-2, N-5): con COMPRAVENTA en Serif 12, el relleno izquierdo deja 1.25 mm libres junto al margen y el derecho llega al margen; la spec dice "simétrica" sin definir la alineación. La vista de hoja (E07-T08) debe dibujar lo mismo.
- **Refs:** docs/06 §6.4 y §6.7, ADR-0001, `packages/pdf-renderer/src/protocol.ts` (leadingFiller)
- **Depende de:** E04-T02
- **Skills:** psv-layout-engine, psv-pdf-print
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. En un título centrado con relleno, la distancia del margen izquierdo al primer guion es igual a la del último guion al margen derecho (±0.01 mm).
  2. docs/06 describe la alineación de cada relleno y el subrayado entre palabras.
- **DoD específica:** golden `protocolo` regenerado con el diff explicado en el Log; `RENDERER_VERSION` actualizado.
- **Verificación:** `pnpm --filter @psv/pdf-renderer test` y `test:golden`

### E04-T11 — Cobertura del golden: VUELTO, impresora y control negativo
- **Objetivo:** agregar al golden un caso con corrección de impresora distinta por cara que rasterice también el VUELTO, y un control negativo que demuestre que un corrimiento de 0.5 mm se detecta.
- **Por qué:** revisión `layout-qa` de E04 (SF-4, SF-5): `raster.ts` usa `-singlefile` (solo la página 1), ningún caso usa `printer` y la igualdad Node = navegador (S13) solo se comprobó a mano porque la CI no corre e2e.
- **Refs:** docs/12 §Golden, `packages/pdf-renderer/test/golden/`, `e2e/pdf-hash`
- **Depende de:** E04-T06
- **Skills:** psv-pdf-print, psv-testing
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Existe el caso `protocolo-calibrado` con FRENTE y VUELTO rasterizados y comparados.
  2. Una prueba renderiza con `dxMm: 0.5` y exige píxeles distintos contra el golden.
  3. La CI corre `pnpm -w e2e -- --grep pdf-hash`, o queda registrada la razón para no hacerlo.
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/pdf-renderer test:golden` (con poppler o `PSV_GOLDEN_DOCKER=1`)

### E04-T12 — Trazabilidad del PDF: /ID, engineVersion y versión del renderer
- **Objetivo:** escribir en el PDF un `/ID` derivado del `outputHash` del `LayoutResult`, y `engineVersion` y `outputHash` en los metadatos; crear `packages/pdf-renderer/CHANGELOG.md` con la regla de subir `RENDERER_VERSION` cada vez que cambie un golden.
- **Por qué:** revisión `layout-qa` de E04 (SF-6): hoy el PDF solo lleva `Creator`, sin `/ID` ni versión del motor, así que dos PDF del mismo folio hechos con versiones distintas no se distinguen ni se ligan a su `LayoutResult` (ADR-0002, skill psv-pdf-print).
- **Refs:** ADR-0002, skill psv-pdf-print, `packages/pdf-renderer/src/pdf.ts`, `src/version.ts`
- **Depende de:** E04-T05
- **Skills:** psv-pdf-print
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. El trailer del PDF tiene `/ID [<h> <h>]` derivado del `outputHash`, y los metadatos traen `engineVersion` y `outputHash`.
  2. Dos renders de la misma entrada siguen dando el mismo sha256 (S12) y Node = navegador (S13).
- **DoD específica:** golden y huellas e2e regenerados con el diff explicado en el Log.
- **Verificación:** `pnpm --filter @psv/pdf-renderer test`, `test:golden` y `pnpm -w e2e -- --grep pdf-hash`
