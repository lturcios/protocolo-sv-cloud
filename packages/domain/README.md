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

## Cómo probar

```bash
pnpm --filter @psv/domain test           # unitarias + propiedades fast-check (500 casos), cobertura ≥ 90 %
FC_SEED=7 pnpm --filter @psv/domain test # otra semilla para las propiedades
```
