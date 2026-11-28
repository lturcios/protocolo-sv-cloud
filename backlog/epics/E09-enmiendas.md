# E09 · Enmiendas, entrelíneas y testados

**Objetivo de la épica:** corregir caras ya impresas imprimiendo solo el parche exacto y generar la razón de salvado antes de las firmas.
**Rama:** `feat/E09-enmiendas` · **Requisitos:** FR-AMD-01..04, DR-050..052, spec 06 §8 · **Revisión:** `layout-qa`, `notarial-reviewer`.

---

### E09-T01 — `layoutPatch` en el motor
- **Objetivo:** implementar spec 06 §8 (ENTRELINEADO, TESTADO, ENMENDADO configurable) con golden y propiedades.
- **Por qué:** FR-AMD-02.
- **Refs:** spec 06 §8, DR-052, OQ-003
- **Depende de:** E03-T13
- **Skills:** psv-layout-engine, psv-testing
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. ENTRELINEADO se ubica entre los renglones indicados y no excede el ancho útil (o emite advertencia).
  2. TESTADO genera una raya que cubre exactamente desde el inicio de la primera palabra hasta el fin de la última del rango.
  3. ENMENDADO por defecto = TESTADO del original + ENTRELINEADO del nuevo texto (parámetro `amendmentMode`).
  4. Nuevo golden; `ENGINE_VERSION` sube a 1.1.0 (minor: nueva capacidad).
- **DoD específica:** `layout-qa`.
- **Verificación:** `pnpm --filter @psv/layout-engine test && pnpm --filter @psv/layout-engine test:golden`

### E09-T02 — Modelo y endpoints de enmiendas
- **Objetivo:** modelo `Amendment` + migración + RLS; `POST/GET/DELETE /instruments/:id/amendments` (DELETE solo si no se imprimió el parche).
- **Por qué:** FR-AMD-01, FR-AMD-04.
- **Refs:** FR-AMD-01, FR-AMD-04
- **Depende de:** E08-T05, E09-T01
- **Skills:** psv-backend-nestjs, psv-prisma-rls
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Solo se aceptan rangos sobre renglones FROZEN del instrumento.
  2. `originalText` se toma del renglón congelado (no del cliente).
  3. Bitácora registra cada enmienda.
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- amendments`

### E09-T03 — Razón de salvado
- **Objetivo:** plantilla configurable DR-051 en Ajustes > Razones; generación automática; inserción antes de los renglones reservados para firmas en la parte no impresa del instrumento; si ya no hay parte no impresa, colocarla como parche en los renglones reservados libres o advertir.
- **Por qué:** FR-AMD-03, DR-050, DR-051.
- **Refs:** FR-AMD-03, DR-050, DR-051, OQ-003
- **Depende de:** E09-T02
- **Skills:** psv-notarial-domain, psv-layout-engine
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Con 1 entrelineado y 2 testados, la razón por defecto es exactamente `Entrelineado: «X» Vale. Testado: «A» – «B» No vale.`
  2. La razón aparece antes de los renglones reservados en la maquetación.
  3. Sin espacio disponible → advertencia `NO_SPACE_FOR_REASON` y la UI lo explica.
- **DoD específica:** `notarial-reviewer`.
- **Verificación:** `pnpm --filter api test -- amendments.reason`

### E09-T04 — Impresión del parche
- **Objetivo:** job `PATCH` que genera PDF solo con los `PatchItem` aplicando el perfil de impresora de la cara.
- **Por qué:** FR-AMD-02.
- **Refs:** skill psv-pdf-print §Modos
- **Depende de:** E09-T02, E08-T03
- **Skills:** psv-pdf-print, psv-backend-nestjs
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. El PDF no contiene ningún texto del renglón original salvo el del parche.
  2. Golden PDF del parche.
- **DoD específica:** —
- **Verificación:** `pnpm --filter worker test -- patch`

### E09-T05 — Interfaz de enmiendas
- **Objetivo:** P-07: selección de palabras en cara congelada, menú contextual, panel con lista y razón editable, "Imprimir solo la corrección".
- **Por qué:** US-06.
- **Refs:** docs/10 P-07
- **Depende de:** E09-T03, E09-T04
- **Skills:** psv-frontend-react
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Seleccionar dos palabras y "Testar" crea la enmienda y la muestra con raya en la vista de hoja.
  2. "Entrelinear aquí" pide el texto y muestra la previsualización entre renglones.
  3. Funciona con teclado (selección con Shift + flechas en la vista de hoja).
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep amendments`

### E09-T06 — Validar con notario el modo ENMENDADO y la razón
- **Objetivo:** confirmar OQ-003 con un notario de confianza de Luis usando una hoja de ejemplo impresa con las dos variantes.
- **Por qué:** DR-051/052 tienen certeza baja.
- **Refs:** OQ-003
- **Depende de:** E09-T05
- **Skills:** psv-notarial-domain
- **Tamaño:** S · **HUMANO:** sí
- **Pasos sugeridos:** Claude genera `fixtures/physical-test/enmiendas-variantes.pdf` y una hoja de preguntas de 3 puntos.
- **Criterios de aceptación:**
  1. OQ-003 resuelta (o decisión explícita de Luis de mantener el valor por defecto) y registrada.
  2. Parámetros actualizados y `verified` según la respuesta.
- **DoD específica:** Engram `decision/oq-003`.
- **Verificación:** revisión de docs/15

### E09-T07 — E2E y cierre
- **Objetivo:** flujo 2 de docs/12.
- **Por qué:** DoD de épica.
- **Refs:** docs/12 flujo 2
- **Depende de:** E09-T05
- **Skills:** psv-testing
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Flujo verde.
  2. `layout-qa`, `notarial-reviewer`, `dod-verifier` APROBADO.
- **DoD específica:** Engram `status/epics/E09`.
- **Verificación:** `pnpm -w e2e --grep amendment-flow`
