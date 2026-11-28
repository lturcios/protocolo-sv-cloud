# @psv/num-letras

Números, montos, fechas, horas, edades, documentos y folios en letras, en español de El Salvador, con exactitud notarial (DR-070 a DR-074, FR-LET-01 a FR-LET-05). Funciones puras, sin dependencias.

## Enteros (DR-070, FR-LET-01)

`toWords(n, { case? })` convierte enteros `0 ≤ n < 10^12` (`number` o `bigint`) a letras, en minúsculas por defecto o en mayúsculas con tildes (`case: 'upper'`).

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

Las opciones de apócope ante sustantivo (`apocope`) y de género (`gender`) llegan en E02-T02.

## Cómo probar

```bash
pnpm --filter @psv/num-letras test           # casos de la ficha y de fixtures/num-letras/casos.csv,
                                             # propiedades fast-check de 5,000 casos; cobertura ≥ 95 %
FC_SEED=7 pnpm --filter @psv/num-letras test # otra semilla
```

Las propiedades incluyen una ida y vuelta: un intérprete de letras independiente, escrito en la prueba, reconstruye `n` desde `toWords(n)`.
