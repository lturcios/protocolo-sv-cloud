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
| `book.validity` | `{ years: 1, lastDayRule: 'DAY_BEFORE_ANNIVERSARY' }` | DR-010/LR-003 (OQ-001) | no |
| `digitalDelivery` | `{ days: 15, dayType: 'CALENDAR' }` | DR-011/LR-004/LR-005 (OQ-007) | no |
| `testimonyWindow` | `{ extraDays: 15, dayType: 'BUSINESS' }` | DR-012/LR-003/LR-006/LR-009 (Decreto 788) | sí |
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
//   sourceRef: 'DR-011/LR-004/LR-005', verified: false, origin: 'DEFAULT', effectiveFrom: null, effectiveTo: null }
```

## Reloj y plazos del libro (FR-BOOK-01 CA3, FR-DL-01)

- `Clock { now(): Date }`: la lógica nunca llama a `new Date()` directamente (docs/17). `FixedClock('2026-03-15T16:00:00Z')` congela el tiempo en pruebas. `todayIn(clock, tz = EL_SALVADOR_TZ)` devuelve la fecha `YYYY-MM-DD` en esa zona (America/El_Salvador, RG-03).
- `computeBookDeadlines({ authorizedAt, exhaustedAt?, deliveredAt?, clock, overrides?, holidays? })` devuelve `{ lastDayToAuthorize, digitalDeliveryDue, testimonyWindowEnd, certainty, sourceRefs }` usando `book.validity`, `digitalDelivery` y `testimonyWindow`. Los testimonios terminan el día hábil 15 después del fin de vigencia, o en `deliveredAt` si la entrega del documento electrónico ocurre antes (LR-009, Decreto 788). `certainty` es `VERIFIED` solo si los tres parámetros están verificados. Reglas de cómputo y casos borde: docs/07 §B (notas), OQ-021 y OQ-022.

```ts
import { computeBookDeadlines, FixedClock } from '@psv/domain';

computeBookDeadlines({ authorizedAt: '2026-09-21', exhaustedAt: '2027-03-10', clock: new FixedClock('2026-11-28T16:00:00Z') });
// { lastDayToAuthorize: '2027-09-20', digitalDeliveryDue: '2027-03-25', testimonyWindowEnd: '2027-10-11',
//   certainty: 'UNVERIFIED', sourceRefs: ['DR-010/LR-003', 'DR-011/LR-004/LR-005', 'DR-012/LR-003/LR-006/LR-009'] }
```

Fechas inválidas, `exhaustedAt` anterior a `authorizedAt` o un feriado mal formado lanzan `RangeError`.

## DUI (DR-060, FR-CLI-01 CA1)

Verificador: cada uno de los 8 dígitos por los pesos 9, 8, 7, 6, 5, 4, 3, 2; `v = (10 - (suma mod 10)) mod 10`. El algoritmo es de uso público y se comprobó con 7 DUI reales el 2026-11-28 (docs/07). Un DUI inválido genera advertencia, no bloqueo. Nunca registres un DUI en logs (docs/11).

| Export | Qué hace |
| --- | --- |
| `normalizeDui(input)` | Quita espacios y guiones: `'0123 4567-8'` → `'01234567-8'`; `null` si no quedan 9 dígitos. No revisa el verificador. |
| `isValidDui(dui)` | `true` si tiene el formato exacto `########-#`, el número no es `00000000` y el verificador coincide. |
| `duiIssue(dui)` | Motivo del rechazo: `FORMAT`, `ZERO_NUMBER` (el número 00000000 nunca se emitió; el primer DUI fue `00000001-8`) o `CHECK_DIGIT`; `null` si es válido. |
| `formatDui(digits)` | `'012345678'` → `'01234567-8'`; `RangeError` si no son exactamente 9 dígitos. |
| `duiCheckDigit(first8)` | Dígito verificador de los primeros 8 dígitos. |

Con estos pesos, algunos cambios de un dígito no alteran el verificador (peso par con diferencia 5, o peso 5 con diferencia par; p. ej. `01234567-8` y `06234567-8` son ambos válidos).

Para comprobar el algoritmo con DUI reales sin exponerlos: guárdalos en un archivo de texto **fuera del repositorio**, uno por línea, y ejecuta `pnpm check:duis <ruta>` (en Git Bash, con barras `/`: `C:/Users/.../duis.txt`). Solo informa `DUI 1: valid` / `NOT valid (motivo)`, nunca el número, y se niega a leer archivos dentro del repo.

## Datos de prueba (`@psv/domain/testing`)

Solo para pruebas y fixtures; el código de producción no lo importa.

- `fakeDui(seed)`: DUI ficticio y determinista con verificador válido, en el rango `9#######-#`. Los DUI actuales empiezan con 0, así que es poco probable que coincida con una persona real (no es garantía).

## Documento resuelto (spec 06 §3, FR-LAY-08)

Del JSON de ProseMirror (editor TipTap) al `ResolvedDoc` que consume el motor, y del texto plano normalizado a posiciones del editor:

| Export | Qué hace |
| --- | --- |
| `pmToResolvedDoc(pmJson)` | Convierte `doc`, `paragraph` (`attrs.textAlign`: justify/left/center), `text` (marcas bold, italic, underline, upper) y `hardBreak`. Copia el texto sin normalizar. Cualquier otro nodo, marca o alineación (incluidas variables sin resolver) lanza `DomainError('PSV-INSTR-010', { type, path })`, sin el texto del documento. |
| `normalizeDoc(doc, { keepNbsp? })` | Aplica los pasos 1–5 de la normalización; es lo que lee el motor. |
| `normalizeText(texto, { keepNbsp?, upper? })` | La misma normalización para un texto suelto. |
| `toPlainText(doc, { keepNbsp? })` | Texto plano (párrafos separados por salto de línea, saltos forzados como U+2028 `LINE_BREAK_CHAR`) y las tablas de posiciones. |
| `mapPlainToPm(plain, offset)` / `mapPmToPlain(plain, pos)` | Offset del texto plano ↔ posición de ProseMirror. Para todo offset válido, `mapPmToPlain(mapPlainToPm(o)) = o`. |

`normalizeDoc` y `toPlainText` reciben el documento **crudo** de `pmToResolvedDoc`, porque las posiciones dependen del texto original. Los detalles de la normalización (espacios no separables, saltos forzados, expansiones como ß → SS) están en las aclaraciones de spec 06 §3.

```ts
import { mapPlainToPm, pmToResolvedDoc, toPlainText } from '@psv/domain';

const raw = pmToResolvedDoc(editor.getJSON());
const plain = toPlainText(raw);          // plain.text: "hola mundo" para "hola   mundo"
editor.commands.setTextSelection(mapPlainToPm(plain, line.src.from)); // clic en un renglón (E07)
```

## Errores de dominio (docs/17)

`DomainError(code, details?)` toma del catálogo (`src/errors.ts`) la clave i18n del mensaje y el estado HTTP sugerido; el filtro global de la API lo convierte en `{ error: { code, message, details? } }` (E05-T01). `details` nunca lleva datos personales.

| Export | Qué es |
| --- | --- |
| `DOMAIN_ERROR_AREAS` | Áreas: AUTH, BOOK, SHEET, INSTR, LINE, PRT, AMD, CLI, TPL, CALC, RULE, AUD. |
| `DOMAIN_ERROR_LIST` | Lista `{ code, httpStatus, i18nKey }`; una prueba exige códigos y claves únicos. |
| `DOMAIN_ERRORS` | El mismo catálogo como mapa `código → { httpStatus, i18nKey }` (congelado). |

Reglas para agregar un código:

- Formato `PSV-<AREA>-<NNN>`; la clave i18n va bajo su área (`errors.book.expired`).
- Un código nunca se reutiliza ni se renumera; los números pueden saltarse.
- Solo se registra un código cuando el caso ya está descrito en el backlog o en docs, con la fuente en un comentario.
- Los textos en español de cada clave los aportan la API (E05-T01) y la web (E07).

## Cómo probar

```bash
pnpm --filter @psv/domain test           # unitarias + propiedades fast-check (500 casos), cobertura ≥ 90 %
FC_SEED=7 pnpm --filter @psv/domain test # otra semilla para las propiedades
```
