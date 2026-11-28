# @psv/num-letras

Números, montos, fechas, horas, edades, documentos y folios en letras, en español de El Salvador, con exactitud notarial (DR-070 a DR-074, FR-LET-01 a FR-LET-05). Funciones puras, sin dependencias.

## Enteros (DR-070, FR-LET-01)

`toWords(n, { case?, gender?, apocope? })` convierte enteros `0 ≤ n < 10^12` (`number` o `bigint`) a letras, en minúsculas por defecto o en mayúsculas con tildes (`case: 'upper'`).

```ts
import { toWords } from '@psv/num-letras';

toWords(22);                       // "veintidós"
toWords(101);                      // "ciento uno"
toWords(21000);                    // "veintiún mil"
toWords(1000000);                  // "un millón"
toWords(2026, { case: 'upper' });  // "DOS MIL VEINTISÉIS"
```

Reglas:

- 16–29 son una sola palabra, con tilde donde corresponde ("dieciséis", "veintidós", "veintitrés", "veintiséis").
- 100 es "cien"; 101–199 empiezan con "ciento"; 500, 700 y 900 son "quinientos", "setecientos" y "novecientos".
- 1 000 es "mil" (nunca "un mil"); 1 000 000 es "un millón"; 2 000 000, "dos millones"; 10^9, "mil millones".
- Ante "mil" y "millón/millones", "uno" se acorta siempre: "veintiún mil", "treinta y un mil", "ciento un mil", "veintiún millones".
- Un número negativo, no entero o ≥ 10^12 lanza `RangeError`.

### Apócope y género (E02-T02)

- `apocope: true` acorta la unidad final antes de un sustantivo masculino: 1 → "un" ("un dólar"), 21 → "veintiún", 31 → "treinta y un", 101 → "ciento un".
- `gender: 'f'` pone en femenino la unidad final y las centenas: 1 → "una" ("una hora"), 21 → "veintiuna", 200 → "doscientas", 200 000 → "doscientas mil".
- Ante "mil" se usa siempre "un"/"veintiún" (21 000 → "veintiún mil" con cualquier opción), y el grupo de millones queda en masculino ("doscientos millones", "un millón"), porque "mil" y "millón" son masculinos.
- Si se piden las dos opciones, manda `gender: 'f'`.

```ts
toWords(1, { apocope: true });     // "un"
toWords(200, { gender: 'f' });    // "doscientas"
toWords(221001, { gender: 'f' }); // "doscientas veintiún mil una"
```

## Cómo probar

```bash
pnpm --filter @psv/num-letras test           # casos de la ficha y de fixtures/num-letras/casos.csv,
                                             # propiedades fast-check de 5,000 casos; cobertura ≥ 95 %
FC_SEED=7 pnpm --filter @psv/num-letras test # otra semilla
```

Las propiedades incluyen una ida y vuelta: un intérprete de letras independiente, escrito en la prueba, reconstruye `n` desde `toWords(n)`.
