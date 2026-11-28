# E12 · Calculadora de costos e impuestos (`@psv/calc`)

**Objetivo de la épica:** presupuesto confiable en un minuto: CNR, ITBR, honorarios, IVA, retención, con fuentes y vigencias visibles.
**Rama:** `feat/E12-calc` · **Requisitos:** FR-CALC-01..04, LR-020..024, docs/09 · Paquete puede adelantarse en paralelo (T01–T03). · **Revisión:** `notarial-reviewer`.

---

### E12-T01 — Esquema y carga de tarifas versionadas
- **Objetivo:** esquema zod de tarifas, `loadTariffs(dir)`, `selectTariff(code, asOf)`, archivos iniciales desde `fixtures/tariffs/`.
- **Por qué:** ADR-0008, FR-CALC-04.
- **Refs:** docs/09, ADR-0008
- **Depende de:** E00-T03
- **Skills:** psv-calculations
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Tarifas con rangos de vigencia superpuestos para el mismo código → error de carga.
  2. `selectTariff` elige la versión vigente en la fecha (caso 10 de docs/09).
- **DoD específica:** cobertura ≥ 95%.
- **Verificación:** `pnpm --filter @psv/calc test`

### E12-T02 — Fórmulas: ITBR, honorarios, IVA, retención, totales
- **Objetivo:** `quote()` con docs/09 §1, §3–§6 y casos 1–8.
- **Por qué:** FR-CALC-01.
- **Refs:** docs/09, LR-020, LR-022..024
- **Depende de:** E12-T01
- **Skills:** psv-calculations, psv-testing
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Casos 1–8 de docs/09 exactos.
  2. Propiedad: `clientTotal` = suma de líneas pagadas por el cliente (500 casos).
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/calc test`

### E12-T03 — Reglas de derechos CNR
- **Objetivo:** tipos `PERCENT`, `FIXED`, `PER_LOT`, `TIERED` y tabla provisional `verified:false`; caso 9 (acto sin tarifa).
- **Por qué:** FR-CALC-01/02; OQ-018.
- **Refs:** docs/09 §2, LR-021, OQ-018
- **Depende de:** E12-T01
- **Skills:** psv-calculations
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Golden de forma: compraventa $5,000 → $31.50 y $500,000 → $3,150.00 con la tabla provisional.
  2. `PER_LOT` con mínimo: 2 lotes × $9.70 → $34.28 (mínimo).
  3. Todas las líneas CNR llevan `verified:false` y la advertencia `TARIFF_UNVERIFIED`.
- **DoD específica:** `notarial-reviewer`.
- **Verificación:** `pnpm --filter @psv/calc test`

### E12-T04 — API de cálculo y presupuestos
- **Objetivo:** `POST /calc/quote` (sin persistir), `POST /calc/quotes` (persistir `CalcQuote` + migración + RLS), carga de tarifas a `system_tariffs` en seed.
- **Por qué:** FR-CALC-01, FR-CALC-04.
- **Refs:** docs/05
- **Depende de:** E12-T02, E12-T03, E05-T02
- **Skills:** psv-backend-nestjs, psv-calculations
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. El resultado persistido guarda las versiones de tarifas usadas.
  2. `app_user` no puede modificar `system_tariffs`.
- **DoD específica:** prueba RLS.
- **Verificación:** `pnpm --filter api test -- calc`

### E12-T05 — Pantalla Calculadora
- **Objetivo:** P-11 con actos múltiples, resultado con fuente por línea y badges de verificación, "Copiar resumen".
- **Por qué:** US-09, G-04.
- **Refs:** docs/10 P-11, OQ-014
- **Depende de:** E12-T04, E07-T01
- **Skills:** psv-frontend-react, psv-calculations
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Compraventa $100,000 muestra ITBR $2,142.86 con tooltip de fuente LR-020.
  2. La retención aparece como "retenido por el cliente" y no suma al total.
  3. Un presupuesto completo se arma en < 1 min en la prueba guiada.
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep calculator`

### E12-T06 — Presupuesto en PDF
- **Objetivo:** PDF modo documento con datos del notario, tabla, totales, validez, nota de referencia; descarga y enlace temporal (24 h).
- **Por qué:** FR-CALC-03.
- **Refs:** docs/09 §Presupuesto PDF, E04-T07
- **Depende de:** E12-T05, E04-T07
- **Skills:** psv-pdf-print
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Golden PDF del presupuesto de ejemplo.
  2. El enlace temporal expira a las 24 h (prueba con reloj).
- **DoD específica:** Engram `status/epics/E12`.
- **Verificación:** `pnpm --filter api test -- quote.pdf && pnpm -w e2e --grep quote-pdf`
