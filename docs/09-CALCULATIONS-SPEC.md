# 09 — Especificación de cálculos (`@psv/calc`)

## Principios
- Aritmética con `decimal.js` (precisión 20, redondeo `ROUND_HALF_UP`), nunca `number` para dinero.
- Redondeo final por línea a 2 decimales; el total es la suma de líneas ya redondeadas.
- Cada tarifa es un dato versionado (ADR-0008) con `effectiveFrom`, `sourceRef`, `verified`.
- El cálculo es una función pura: `quote(input, tariffs, asOfDate) → QuoteResult`.

## Entrada

```ts
interface QuoteInput {
  asOf: string;                         // fecha ISO del otorgamiento previsto
  acts: Array<{
    actCode: string;                    // p. ej. 'COMPRAVENTA_INMUEBLE', 'HIPOTECA', 'CANCELACION_HIPOTECA', 'DONACION_INMUEBLE', 'PODER', 'COMPRAVENTA_VEHICULO'
    value?: string;                     // monto en USD como string decimal
    lots?: number;                      // número de inmuebles/matrículas
  }>;
  fees: { mode: 'FIXED' | 'PERCENT'; amount: string; minimum?: string };
  vat: { apply: boolean };              // IVA sobre honorarios
  withholding: { apply: boolean };      // retención de renta sobre honorarios
  otherCosts: Array<{ label: string; amount: string; taxable: boolean }>;
}
```

## Salida

```ts
interface QuoteResult {
  lines: Array<{ code: string; label: string; base?: string; rate?: string; amount: string; sourceRef: string; tariffVersion: string; verified: boolean; payer: 'CLIENTE' | 'NOTARIO_RETIENE' }>;
  totals: { registry: string; transferTax: string; fees: string; vat: string; withholding: string; others: string; clientTotal: string; notaryNet: string };
  warnings: Array<{ code: 'TARIFF_UNVERIFIED' | 'ACT_NOT_IN_TABLE' | 'VALUE_REQUIRED'; message: string }>;
}
```

## Fórmulas

### 1. Impuesto de transferencia de bienes raíces (LR-020, verificado)
```
itbr = max(0, value - 28571.43) × 0.03
```
Aplica a actos con `transfersRealEstate = true` en la tabla de actos (compraventa, donación de inmueble, dación en pago…). La lista de actos gravados y exenciones se modela como dato; en MVP solo compraventa y donación de inmueble con `verified:false` para donación (OQ-013).

### 2. Derechos de registro CNR (LR-021, NO verificado)
Tabla `CNR_REGISTRY` con reglas por acto:
```json
{ "actCode": "COMPRAVENTA_INMUEBLE", "rule": { "type": "PERCENT", "rate": "0.0063", "minimum": null }, "perLot": null }
```
Tipos de regla soportados: `PERCENT` (con mínimo opcional), `FIXED`, `PER_LOT` (monto por inmueble con mínimo), `TIERED` (tramos). Hasta que Luis confirme la tabla oficial, todas las filas tienen `verified:false` y la interfaz lo advierte.
Valores de referencia observados en el competidor (solo para golden tests de forma, no como verdad): compraventa $5,000 → $31.50; $500,000 → $3,150.00; partición $9.70 por lote con mínimo $34.28.

### 3. Honorarios
- `FIXED`: `fees = amount`.
- `PERCENT`: `fees = max(minimum ?? 0, value × amount/100)` sobre el valor del acto principal.
- No hay arancel oficial (LR-024): los define el notario.

### 4. IVA (LR-022)
`vat = fees × 0.13` si `vat.apply`. Base: solo honorarios y otros costos marcados `taxable`.

### 5. Retención de renta (LR-023)
`withholding = fees × 0.10` si `withholding.apply`. No suma al total del cliente: se muestra como "retenido por el cliente" y reduce el neto del notario.

### 6. Totales
```
clientTotal = registry + transferTax + fees + vat + others   (retención no se suma: el cliente la entera a Hacienda)
notaryNet   = fees + vat_taxableOthers - withholding
```
> La presentación exacta (quién paga qué) se valida con un contador (OQ-014). La interfaz muestra la explicación de cada línea.

## Casos de prueba obligatorios (`packages/calc/test/cases.json`)
1. Compraventa $25,000: ITBR = 0.
2. Compraventa $28,571.43: ITBR = 0.
3. Compraventa $28,571.44: ITBR = $0.00 (0.01 × 0.03 = 0.0003 → 0.00).
4. Compraventa $100,000: ITBR = $2,142.86.
5. Compraventa $500,000: ITBR = $14,142.86.
6. Honorarios fijos $300 con IVA: IVA $39.00.
7. Honorarios 1% de $80,000 con mínimo $250: $800.
8. Retención 10% de $300: $30.00, no suma al total del cliente.
9. Acto sin tarifa en tabla: advertencia `ACT_NOT_IN_TABLE` y línea en 0.
10. Fecha anterior a la vigencia de una tarifa: usa la versión vigente en esa fecha.

## Presupuesto PDF
Generado con `@psv/pdf-renderer` (modo documento libre, no protocolo): encabezado con datos del notario, cliente/operación, tabla de líneas con fuente, totales, validez, nota "Montos de referencia; las tarifas oficiales pueden variar".
