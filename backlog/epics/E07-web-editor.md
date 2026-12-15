# E07 · Aplicación web: estructura, libros y editor con vista de hoja

**Objetivo de la épica:** interfaz responsive en español con autenticación, asistente inicial, panel, libros, ajustes y el editor de instrumentos con vista de hoja exacta alimentada por el motor.
**Rama:** `feat/E07-web` · **Requisitos:** FR-EDIT-02..08, NFR-USE-01..03, NFR-PERF-04, NFR-FID-02, docs/10 P-01..P-05 · **Revisión:** `layout-qa` (vista de hoja) + `dod-verifier`.

---

### E07-T01 — Estructura de la app, autenticación e i18n
- **Objetivo:** router, layout con navegación (lateral/inferior), cliente HTTP con cookies y CSRF, React Query, `i18n/es-SV.ts` + `t()`, pantallas P-01 (registro, login con MFA, verificación, recuperación), regla de lint de literales.
- **Por qué:** base de todas las pantallas.
- **Refs:** docs/10 P-01, ADR-0007, skill psv-frontend-react
- **Depende de:** E05-T06, E00-T09
- **Skills:** psv-frontend-react, psv-security-privacy
- **Tamaño:** L · **HUMANO:** no
- **Criterios de aceptación:**
  1. Flujo completo registro → verificación (Mailpit) → login → app, en Playwright.
  2. Login con MFA activo pide el código.
  3. Refresco transparente del access token al expirar (prueba con reloj o token corto).
  4. Ningún literal visible en JSX de `features/` (lint).
  5. axe sin violaciones serious/critical en P-01.
- **DoD específica:** `dod-verifier` (tamaño L).
- **Verificación:** `pnpm -w e2e --grep auth`

### E07-T02 — Asistente inicial
- **Objetivo:** P-02 en 4 pasos con progreso guardado.
- **Por qué:** activación del notario nuevo.
- **Refs:** docs/10 P-02
- **Depende de:** E07-T01, E06-T03
- **Skills:** psv-frontend-react
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Un usuario nuevo es llevado al asistente tras verificar.
  2. Puede omitir el paso de impresora y retomarlo desde Ajustes.
  3. Al terminar existe el primer libro y aterriza en el Panel.
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep onboarding`

### E07-T03 — Panel
- **Objetivo:** P-03 con tarjeta del libro, próxima posición en lenguaje natural ("folio cuatro vuelto, renglón nueve" con número y letras), alertas con fuente y certeza.
- **Por qué:** FR-BOOK-02, G-02.
- **Refs:** docs/10 P-03, FR-BOOK-02
- **Depende de:** E07-T02, E06-T04
- **Skills:** psv-frontend-react
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Colores de vencimiento según docs/10 P-03 (prueba de componente con tres casos).
  2. Plazos `UNVERIFIED` muestran la etiqueta "pendiente de verificación".
  3. Estados vacío, cargando y error implementados.
- **DoD específica:** —
- **Verificación:** `pnpm --filter web test && pnpm -w e2e --grep panel`

### E07-T04 — Libros: lista y detalle con cuadrícula de hojas
- **Objetivo:** P-04: cuadrícula de folios con mitades frente/vuelto por estado, tabla de instrumentos, acciones (agregar hojas, inutilizar con motivo).
- **Por qué:** FR-BOOK-02/03/06.
- **Refs:** docs/10 P-04
- **Depende de:** E07-T03, E06-T05
- **Skills:** psv-frontend-react
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. La cuadrícula de 25 hojas se ve completa en 1280 px y con scroll en 360 px.
  2. Inutilizar pide motivo y confirmación explícita ("Esta acción no se puede deshacer").
  3. Clic en un instrumento abre el editor.
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep books`

### E07-T05 — Ajustes: notario, tipografía, perfiles de hoja
- **Objetivo:** P-12 parcial: perfil del notario, tipografía por defecto, perfiles de hoja (lista, duplicar, editar con vista previa sobre la imagen de la hoja y advertencia de medidas provisionales).
- **Por qué:** FR-NOT-01/02, FR-SHEET-02.
- **Refs:** docs/10 Ajustes
- **Depende de:** E07-T01, E06-T02
- **Skills:** psv-frontend-react
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Editar un margen actualiza la vista previa de renglones al instante.
  2. Perfil del sistema muestra "solo lectura · duplicar para editar".
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep settings`

### E07-T06 — Editor TipTap
- **Objetivo:** editor con extensiones de la skill, barra de formato, filtro de pegado desde Word, autoguardado (5 s) con estado, conflicto 409, historial de versiones con restauración.
- **Por qué:** FR-EDIT-02, FR-EDIT-04, FR-EDIT-06, FR-EDIT-07.
- **Refs:** skill psv-frontend-react §Editor
- **Depende de:** E07-T01, E06-T08
- **Skills:** psv-frontend-react
- **Tamaño:** L · **HUMANO:** no
- **Criterios de aceptación:**
  1. Pegar HTML de Word de `fixtures/paste/word-sample.html` conserva negritas/cursivas/subrayado y descarta tabla e imagen con aviso.
  2. Pegar `<img src=x onerror=alert(1)>` no ejecuta nada y no queda en el documento.
  3. Indicador "Guardado / Sin guardar / Sin conexión" accesible (`aria-live`).
  4. Conflicto de versión abre diálogo con opciones "Recargar" y "Guardar como nueva versión".
- **DoD específica:** `dod-verifier` (tamaño L).
- **Verificación:** `pnpm --filter web test && pnpm -w e2e --grep editor`

### E07-T07 — Web Worker de maquetación y fuentes
- **Objetivo:** `layout.worker.ts` que carga `@psv/fonts` y `@psv/layout-engine`, recibe `{doc, sheet, typography, start, book}` y devuelve `LayoutResult`; `@font-face` con los mismos archivos.
- **Por qué:** ADR-0001; no bloquear la interfaz (NFR-PERF-01).
- **Refs:** skill psv-frontend-react §Vista de hoja
- **Depende de:** E07-T06, E03-T09
- **Skills:** psv-frontend-react, psv-layout-engine
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. El `outputHash` del worker web es igual al del servidor para 5 documentos de prueba.
  2. Escribir continuamente no congela la UI (prueba: la tecla se refleja en < 50 ms mientras se maqueta un documento de 30 caras).
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep layout-worker`

### E07-T08 — Vista de hoja (SVG)
- **Objetivo:** componente `SheetView` según la skill: fondo, palabras en mm, subrayados, rellenos, numeración opcional, miniaturas de caras, zoom 50–200%, caras congeladas con candado.
- **Por qué:** FR-EDIT-03; "pantalla = papel".
- **Refs:** FR-EDIT-03, docs/10 P-05
- **Depende de:** E07-T07, E04-T10
- **Skills:** psv-frontend-react, psv-layout-engine
- **Tamaño:** L · **HUMANO:** no
- **Criterios de aceptación:**
  1. Cero usos de `measureText/getBBox/getBoundingClientRect` en `features/sheet-view` (lint).
  2. Actualización ≤ 300 ms tras dejar de escribir con 30 caras (FR-EDIT-03 CA1) medida en Playwright con `performance.now()`.
  3. Rellenos de guiones idénticos en cantidad a los del PDF (prueba que compara contra `renderProtocol`).
- **DoD específica:** `layout-qa` + `dod-verifier`.
- **Verificación:** `pnpm -w e2e --grep sheet-view`

### E07-T09 — Vínculo vista de hoja ↔ editor
- **Objetivo:** clic en renglón → cursor en el editor (FR-EDIT-03 CA2); cursor en el editor → resaltar renglón y desplazar a la cara.
- **Por qué:** edición cómoda y base de la selección para enmiendas.
- **Refs:** FR-EDIT-03, FR-LAY-08, E01-T06
- **Depende de:** E07-T08
- **Skills:** psv-frontend-react
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Clic en el renglón 7 de folio 1 vuelto posiciona el cursor al inicio del texto de ese renglón (prueba e2e comparando el texto a la derecha del cursor).
  2. Mover el cursor resalta el renglón correcto.
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep sheet-link`

### E07-T10 — Barra de tipografía, posición de inicio y advertencias
- **Objetivo:** controles de familia/tamaño/justificado/relleno por instrumento, selector de posición de inicio (por defecto del panel), franja de advertencias del motor e indicador de renglones reservados para firmas.
- **Por qué:** FR-EDIT-05, FR-LAY-06, DR-020.
- **Refs:** docs/10 P-05
- **Depende de:** E07-T08
- **Skills:** psv-frontend-react, psv-notarial-domain
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Cambiar el tamaño recalcula la vista y el contador de caras.
  2. `INVADES_RESERVED_TAIL` muestra el mensaje en español de docs/10.
  3. Cambiar la posición de inicio a un folio inutilizado no es posible (validación).
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep typography`

### E07-T11 — Responsive y móvil
- **Objetivo:** en < 1024 px, pestañas Texto (solo lectura) / Hoja; navegación inferior; panel y libros cómodos en 360 px.
- **Por qué:** NFR-USE-02; consulta desde el celular (US-12).
- **Refs:** NFR-USE-02, docs/10
- **Depende de:** E07-T10
- **Skills:** psv-frontend-react
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Capturas de Playwright en 360/768/1280 de Panel, Libro y Editor sin desbordes horizontales.
  2. axe sin serious/critical en las tres resoluciones.
- **DoD específica:** capturas en `odd/tasks/E07-web-evidence/`.
- **Verificación:** `pnpm -w e2e --grep responsive`

### E07-T12 — Paridad visual SVG vs PDF
- **Objetivo:** prueba que renderiza la vista de hoja a 150 dpi equivalentes y la compara por cajas de palabra con el PDF rasterizado del mismo `LayoutResult`.
- **Por qué:** NFR-FID-02.
- **Refs:** NFR-FID-02, docs/12
- **Depende de:** E07-T08, E04-T06
- **Skills:** psv-testing, psv-pdf-print
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Para 5 casos golden, el desplazamiento máximo por palabra ≤ 1 px a 150 dpi.
- **DoD específica:** `layout-qa`.
- **Verificación:** `pnpm -w e2e --grep parity`
