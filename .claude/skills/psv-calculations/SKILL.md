---
name: psv-calculations
description: Cálculo de derechos CNR, impuesto de transferencia de bienes raíces, honorarios, IVA y retención con tarifas versionadas (@psv/calc) y presupuestos. Úsala en tareas de packages/calc, módulo calc de la API o la pantalla Calculadora.
---

# Cálculos

Spec: `docs/09-CALCULATIONS-SPEC.md` (fórmulas y 10 casos obligatorios). Ley: LR-020 a LR-024.

## Reglas
- `decimal.js` siempre; strings en la frontera; `ROUND_HALF_UP` a 2 decimales por línea.
- Tarifas en `packages/calc/src/tariffs/*.json` validadas con zod al cargar: `{ code, effectiveFrom, effectiveTo?, sourceRef, verified, rules[] }`.
- `selectTariff(code, asOf)` elige la versión vigente; si no hay → advertencia, no excepción.
- Cada línea del resultado lleva `sourceRef`, `tariffVersion` (effectiveFrom) y `verified`.
- Sin números legales en código fuera de los JSON de tarifas (ADR-0008); la prueba `no-magic-legal-numbers` lo vigila.
- El ITBR (3% sobre exceso de 28,571.43) está verificado; CNR no (OQ-018); IVA/retención: presentación pendiente (OQ-014).

## Interfaz
- Mostrar cada línea con un ícono de información → fuente + vigencia; badge "pendiente de verificación" si `verified:false`.
- El presupuesto PDF incluye la nota de referencia de la spec.
