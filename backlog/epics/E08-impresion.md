# E08 · Impresión, confirmación y congelamiento

**Objetivo de la épica:** imprimir caras con perfiles calibrados, confirmar el resultado y congelar los renglones con huella encadenada, de forma transaccional y verificable.
**Rama:** `feat/E08-impresion` · **Requisitos:** FR-PRN-01..03, FR-PRT-01..05, FR-LINE-03..04, NFR-REL-03, ADR-0006 · **Revisión:** `layout-qa`, `security-reviewer`, `dod-verifier`.

---

### E08-T01 — Perfiles de impresora (API + UI)
- **Objetivo:** modelo `PrinterProfile` + migración + RLS + CRUD + pantalla en Ajustes.
- **Por qué:** FR-PRN-01.
- **Refs:** FR-PRN-01
- **Depende de:** E07-T05
- **Skills:** psv-backend-nestjs, psv-frontend-react, psv-prisma-rls
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Rangos de FR-PRN-01 validados en API y formulario.
  2. Offsets independientes para FRENTE y VUELTO.
  3. Prueba RLS de la tabla.
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- printer && pnpm -w e2e --grep printer`

### E08-T02 — Flujo de calibración
- **Objetivo:** P-08: descargar hoja de calibración (job `CALIBRATION`), formulario de desviaciones en dos puntos, cálculo con `solveCalibration`, guardar y generar nueva prueba.
- **Por qué:** FR-PRN-02/03, G-01.
- **Refs:** docs/10 P-08, E04-T03
- **Depende de:** E08-T01, E08-T03
- **Skills:** psv-frontend-react, psv-pdf-print
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Con desviaciones de ejemplo, el perfil guardado coincide con `solveCalibration`.
  2. Las instrucciones en pantalla incluyen "Imprime al 100 %" y cómo superponer contra la luz.
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep calibration`

### E08-T03 — Trabajos de impresión y worker de render
- **Objetivo:** modelo `PrintJob` + migración + RLS; `POST /instruments/:id/print-jobs` (PROTOCOL/TEST), `POST /print-jobs/calibration`; cola `render-pdf`; processor en `apps/worker` que genera el PDF, lo guarda cifrado, calcula sha256 y marca READY; `GET /print-jobs/:id` y `GET /print-jobs/:id/pdf` (stream descifrado).
- **Por qué:** FR-PRT-01, FR-PRT-04, NFR-PERF-02.
- **Refs:** docs/04 §3.2, skill psv-backend-nestjs §Colas
- **Depende de:** E06-T08, E04-T05, E05-T09
- **Skills:** psv-backend-nestjs, psv-pdf-print, psv-prisma-rls
- **Tamaño:** L · **HUMANO:** no
- **Criterios de aceptación:**
  1. Pedir caras que no son la siguiente cara no impresa en orden → 409 (no se puede saltar caras).
  2. El PDF de 10 caras se genera en ≤ 2 s en el worker (bench).
  3. `pdfSha256` coincide con el sha256 del PDF descargado.
  4. Job idempotente: reintentar no duplica archivos.
  5. Descargar el PDF de otro inquilino → 404.
- **DoD específica:** `dod-verifier` (tamaño L).
- **Verificación:** `pnpm --filter api test -- print && pnpm --filter worker test`

### E08-T04 — Diálogo de impresión
- **Objetivo:** P-06 pasos 1–3: elegir caras y perfil, botones prueba/protocolo, recordatorio de hoja y cara, apertura del PDF.
- **Por qué:** US-04, US-05.
- **Refs:** docs/10 P-06
- **Depende de:** E08-T03, E07-T10
- **Skills:** psv-frontend-react
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Por defecto propone la siguiente cara no impresa con el texto "Coloca la hoja folio X por la cara FRENTE/VUELTO".
  2. Muestra progreso mientras el job está en cola y error con código si falla.
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep print-dialog`

### E08-T05 — Confirmación por cara y congelamiento transaccional
- **Objetivo:** modelo `SideConfirmation` + migración + RLS; `POST /print-jobs/:id/confirm` que en una transacción: registra confirmación, congela renglones con hash encadenado (ADR-0006), guarda `sideHash`, actualiza estado de hoja e instrumento (`end*`, `status`), bitácora.
- **Por qué:** FR-PRT-03, FR-LINE-03, NFR-REL-03.
- **Refs:** FR-PRT-03, FR-LINE-03, ADR-0006, docs/05 regla 3
- **Depende de:** E08-T03
- **Skills:** psv-backend-nestjs, psv-prisma-rls, psv-layout-engine
- **Tamaño:** L · **HUMANO:** no
- **Criterios de aceptación:**
  1. Tras OK, todos los renglones de la cara están FROZEN con `hash` y `prevHash` correctos (recalculados en la prueba).
  2. Si falla cualquier paso (simulado), no queda nada congelado (rollback).
  3. Confirmar dos veces la misma cara → 409.
  4. El primer renglón congelado del libro usa `prevHash = sha256("PSV-BOOK:" + bookId)`.
  5. La hoja pasa a `USADA` cuando sus dos caras están congeladas; a `EN_USO` con una.
- **DoD específica:** `security-reviewer` + `dod-verifier`.
- **Verificación:** `pnpm --filter api test -- confirm`

### E08-T06 — Impresión fallida
- **Objetivo:** P-06 paso 4 con "Salió mal" + motivo; opciones "Reintentar en la misma hoja" o "Inutilizar hoja" (E06-T05) y re-maquetar desde la siguiente hoja libre.
- **Por qué:** FR-PRT-03 CA2, DR-006.
- **Refs:** FR-PRT-03, DR-006, OQ-010
- **Depende de:** E08-T05, E08-T04
- **Skills:** psv-frontend-react, psv-backend-nestjs
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. "Inutilizar hoja" deja la hoja `INUTILIZADA`, y la vista de hoja muestra el texto movido al siguiente folio libre.
  2. Se registra el evento `print_side_failed` con motivo.
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep print-failed`

### E08-T07 — Verificación de la cadena del libro
- **Objetivo:** `verifyBookChain(bookId)` + `GET /books/:id/integrity` que recalcula hashes y reporta el primer renglón alterado.
- **Por qué:** FR-LINE-04.
- **Refs:** FR-LINE-04, ADR-0006
- **Depende de:** E08-T05
- **Skills:** psv-backend-nestjs
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Libro intacto → `{ok:true, lines:N}`.
  2. Alterar el texto de un renglón directamente en BD (rol owner, en prueba) → `{ok:false, firstBroken:{folio,side,lineNo}}`.
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- integrity`

### E08-T08 — Bloqueo de edición en caras congeladas
- **Objetivo:** en el editor, el texto que cae en caras congeladas es de solo lectura (decoración ProseMirror + filtro de transacciones); mensaje que guía a "Enmiendas".
- **Por qué:** FR-EDIT-08, FR-PRT-05.
- **Refs:** FR-EDIT-08, FR-PRT-05
- **Depende de:** E08-T05, E07-T09
- **Skills:** psv-frontend-react
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Intentar escribir dentro de un rango congelado no cambia el documento y muestra el aviso.
  2. Escribir después del rango congelado funciona normalmente.
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep frozen-edit`

### E08-T09 — E2E del flujo de impresión
- **Objetivo:** flujo 1 de docs/12 completo.
- **Por qué:** DoD de épica.
- **Refs:** docs/12 flujo 1
- **Depende de:** E08-T06, E08-T07, E08-T08, E08-T02
- **Skills:** psv-testing
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. El flujo pasa en desktop-1280.
  2. `layout-qa`, `security-reviewer` y `dod-verifier` APROBADO.
- **DoD específica:** Engram `status/epics/E08`.
- **Verificación:** `pnpm -w e2e --grep print-flow`
