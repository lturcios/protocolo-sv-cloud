# @psv/api-contract

Esquemas zod compartidos por la API (NestJS, `createZodDto`) y la web (react-hook-form): una sola definición para validar en los dos lados. Solo depende de `@psv/domain` y `zod`.

Cada esquema se exporta con el mismo nombre que su tipo (`Typography` es el esquema y el tipo inferido). Los que tienen valores por defecto exportan además `<Nombre>Input` (lo que se envía, antes de aplicar los valores por defecto). Los objetos son estrictos: una clave desconocida es un error.

| Export | Qué valida |
| --- | --- |
| `Id` | UUID (`crypto.randomUUID()`, docs/05). |
| `IsoDate` / `IsoDateTime` | `YYYY-MM-DD` / marca de tiempo UTC (`2026-11-28T16:00:00Z`). |
| `PaginationQuery`, `paginated(item)` | `?cursor=&limit=` (límite 1–100, por defecto 20; convierte el texto de la query a número) y la página `{ items, nextCursor }`. |
| `ErrorResponse` | `{ error: { code, message, details? } }`, con `code` en formato `PSV-<AREA>-<NNN>`; nunca una traza. |
| `Position` | `{ folio, side, line }`, el mismo tipo que `Position` de `@psv/domain`. |
| `Typography` | Spec 06 §5: `sizePt` 8–16 en pasos de 0.5; los campos omitidos toman los valores por defecto de la spec. |
| `SheetGeometry`, `SideGeometry` | Spec 06 §4, y además: ancho útil positivo, `baselinesMm` con un valor por renglón y el último renglón dentro de la hoja. |
| `PrinterOffsets` | Ajuste de impresora de una cara (FR-PRN-01): `dxMm`/`dyMm` ±10 mm en pasos de 0.1; `scaleX`/`scaleY` 0.950–1.050 en pasos de 0.001. |
| `PrinterProfileOffsets` | `{ FRENTE, VUELTO }`: frente y vuelto pueden tener ajustes distintos. |
| `steppedNumber(min, max, paso)` | Número en un rango y múltiplo de un paso decimal, tolerante a la aritmética binaria (0.3 es múltiplo de 0.1). |

```ts
import { PrinterOffsets, Typography } from '@psv/api-contract';

Typography.parse({ family: 'MONO', sizePt: 12 });
// { family: 'MONO', sizePt: 12, align: 'JUSTIFY', blankFill: 'DASHES', fillerMinMm: 3, ... }
Typography.safeParse({ family: 'MONO', sizePt: 8.25 }).success; // false
PrinterOffsets.safeParse({ dxMm: 0, dyMm: 0, scaleX: 1.06, scaleY: 1 }).success; // false
```

## Cómo probar

```bash
pnpm --filter @psv/api-contract test   # cobertura de líneas ≥ 95 %
```
