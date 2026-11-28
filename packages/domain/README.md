# @psv/domain

Tipos y reglas notariales puras (sin efectos, sin E/S) compartidas por la API, el worker, la web y el motor de maquetación.

## Posiciones del libro (DR-003, DR-006, docs/06 §6.5)

Todo el sistema razona en (folio, cara, renglón). El orden total es: folio ascendente, `FRENTE` antes que `VUELTO`, renglón ascendente. Los folios inutilizados nunca se devuelven y como entrada se rechazan.

| Export | Qué hace |
| --- | --- |
| `Side` | `Side.FRENTE`, `Side.VUELTO` (valor y tipo). |
| `Position` | `{ folio, side, line }`, renglón desde 1. |
| `BookLayout` | `{ lineCount: { FRENTE, VUELTO }, firstFolio, lastFolio, voidFolios }`. |
| `comparePositions(a, b)` | Negativo si `a` va antes, positivo si después, 0 si son iguales. |
| `nextPosition(p, book)` | Renglón siguiente, saltando folios inutilizados; `null` después del último renglón del libro. |
| `prevPosition(p, book)` | Renglón anterior; `null` antes del primero. |
| `firstPosition(book)` / `lastPosition(book)` | Primer y último renglón utilizables; `null` si todos los folios están inutilizados. |
| `positionsBetween(from, to, book)` | Todas las posiciones de `from` a `to`, ambas incluidas; vacío si `from` va después de `to`. |

Una posición fuera del libro, en un folio inutilizado o con renglón fuera de rango, o un libro mal formado, lanza `RangeError`.

```ts
import { nextPosition } from '@psv/domain';

const book = { lineCount: { FRENTE: 30, VUELTO: 30 }, firstFolio: 1, lastFolio: 25, voidFolios: [4] };
nextPosition({ folio: 1, side: 'FRENTE', line: 30 }, book); // { folio: 1, side: 'VUELTO', line: 1 }
nextPosition({ folio: 3, side: 'VUELTO', line: 30 }, book); // { folio: 5, side: 'FRENTE', line: 1 }
nextPosition({ folio: 25, side: 'VUELTO', line: 30 }, book); // null: el libro no tiene más hojas
```

Al agotarse el libro, la aritmética devuelve `null`; el motor de maquetación decide cómo mostrar las hojas faltantes (folios virtuales y advertencia `BOOK_OUT_OF_SHEETS`, docs/06 §6.5).

## Parámetros de reglas legales (ADR-0008, NFR-LEGAL-01)

`RULE_PARAMS` (`src/rules/rule-params.ts`) guarda los valores por defecto. Cada parámetro tiene `key`, `value`, `unit`, `sourceRef` (DR-/LR-), `verified` y `notes`. Es inmutable (congelado).

| Clave | Valor por defecto | Fuente | Verificado |
| --- | --- | --- | --- |
| `book.minSheets` | 25 hojas | DR-001/LR-001 | sí |
| `book.validity` | `{ years: 1, lastDayRule: 'DAY_BEFORE_ANNIVERSARY' }` | DR-010 (OQ-001) | no |
| `digitalDelivery` | `{ days: 15, dayType: 'CALENDAR' }` | DR-011/LR-004 (OQ-007) | no |
| `testimonyWindow` | `{ extraDays: 15 }` | DR-012 (OQ-009) | no |
| `signature.reservedLines` | 8 renglones | DR-020 | no |
| `digitalDelivery.scanDpi` | 200 dpi | DR-013/LR-005 | sí |

`getRuleParam(key, asOf, overrides?)` devuelve el valor vigente el día `asOf` (`YYYY-MM-DD`) con su `sourceRef`, `verified` y `origin` (`DEFAULT` u `OVERRIDE`):

- Los overrides vienen de `system_rule_params` (E05-T10): `{ key, value, effectiveFrom, effectiveTo?, sourceRef, verified, notes? }`. `effectiveTo` es el último día vigente (inclusivo); `null` o ausente = sin fin.
- Entre los overrides vigentes gana el de `effectiveFrom` más reciente; si no hay ninguno, se usa el valor por defecto.
- Errores: clave inexistente → `DomainError('PSV-RULE-001')`; override mal formado (valor que no cumple el esquema zod del parámetro, fechas inválidas o invertidas) o dos vigentes con el mismo `effectiveFrom` → `DomainError('PSV-RULE-002')`; `asOf` que no es `YYYY-MM-DD` → `RangeError`.

```ts
import { getRuleParam } from '@psv/domain';

getRuleParam('digitalDelivery', '2026-11-28');
// { key: 'digitalDelivery', value: { days: 15, dayType: 'CALENDAR' }, unit: 'days',
//   sourceRef: 'DR-011/LR-004', verified: false, origin: 'DEFAULT', effectiveFrom: null, effectiveTo: null }
```

## Errores de dominio (docs/17)

`DomainError(code, details?)` toma del catálogo `DOMAIN_ERRORS` (`src/errors.ts`) la clave i18n del mensaje y el estado HTTP sugerido. `details` nunca lleva datos personales. Por ahora el catálogo tiene solo el área `RULE`; E01-T05 agrega las demás.

## Cómo probar

```bash
pnpm --filter @psv/domain test           # unitarias + propiedades fast-check (500 casos), cobertura ≥ 90 %
FC_SEED=7 pnpm --filter @psv/domain test # otra semilla para las propiedades
```
