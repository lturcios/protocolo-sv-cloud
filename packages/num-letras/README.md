# @psv/num-letras

Números, montos, fechas, horas, edades, documentos y folios en letras, en español de El Salvador, con exactitud notarial (DR-070 a DR-074, FR-LET-01 a FR-LET-05). Funciones puras, sin dependencias.

## API

Todas las funciones aceptan `case: "upper" | "lower"` (minúsculas por defecto; las mayúsculas conservan las tildes) y lanzan `RangeError` ante una entrada inválida.

| Función | Entrada | Opciones | Ejemplo |
| --- | --- | --- | --- |
| `toWords(n, opts?)` | entero `0 ≤ n < 10^12` (`number` o `bigint`) | `gender: "m" o "f"`, `apocope: boolean` | `toWords(21000)` → "veintiún mil" |
| `moneyToWords(monto, opts?)` | texto decimal con 0–2 decimales | `cents: "FRACTION" o "WORDS"`, `currency: "USD"` | `"1.00"` → "un dólar de los Estados Unidos de América" |
| `dateToWords(iso, opts?)` | `YYYY-MM-DD` | `firstDay: "uno" o "primero"` | `"2026-03-15"` → "quince de marzo de dos mil veintiséis" |
| `timeToWords(hh, mm, opts?)` | `hh` 0–23, `mm` 0–59 | — | `(10, 30)` → "las diez horas y treinta minutos" |
| `ageAt(nacimiento, fecha, opts?)` | dos fechas ISO | `leapBirthday: "FEB_28" o "MAR_1"` | `("1990-03-16", "2026-03-15")` → `35` |
| `ageToWords(nacimiento, fecha, opts?)` | dos fechas ISO | `leapBirthday: "FEB_28" o "MAR_1"` | → "treinta y cinco años" |
| `digitsToWords(doc, opts?)` | dígitos, letras A–Z y guiones | `hyphenWord`: palabra que configura el notario (por defecto "guion") | `"01234567-8"` → "cero uno … guion ocho" |
| `folioToWords(n)` | entero ≥ 1 | — | `22` → "VEINTIDÓS" |

Los detalles y más ejemplos de cada función están en las secciones siguientes.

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

## Montos en dólares (DR-071, FR-LET-02)

`moneyToWords(monto, { case?, cents?, currency? })` recibe el monto como **texto** (`"25000.50"`), nunca como número de coma flotante: `0` o un entero sin ceros a la izquierda, con 0, 1 o 2 decimales. Cualquier otra forma (más de 2 decimales, negativo, separador de miles, espacios) o un monto de 10^12 dólares o más lanza `RangeError`.

```ts
moneyToWords("25000.50", { case: "upper" });
// "VEINTICINCO MIL DÓLARES DE LOS ESTADOS UNIDOS DE AMÉRICA CON 50/100"
moneyToWords("1000000", { case: "upper" });   // "UN MILLÓN DE DÓLARES DE LOS ESTADOS UNIDOS DE AMÉRICA"
moneyToWords("0.05", { case: "upper", cents: "WORDS" });
// "CERO DÓLARES DE LOS ESTADOS UNIDOS DE AMÉRICA CON CINCO CENTAVOS DE DÓLAR"
moneyToWords("1.00");                            // "un dólar de los Estados Unidos de América"
```

- El entero va con apócope: "UN DÓLAR", "VEINTIÚN DÓLARES", "VEINTIÚN MIL DÓLARES". Singular solo para 1.
- "DE DÓLARES" cuando el entero termina en millón o millones ("UN MILLÓN DE DÓLARES"; pero "UN MILLÓN QUINIENTOS MIL DÓLARES").
- Fuera de TypeScript (JSON de la API, plantillas), `moneyToWords` también rechaza con `RangeError` un monto que no sea texto, un formato de centavos desconocido o una moneda distinta de `USD`.
- Centavos: `FRACTION` (por defecto) siempre con dos dígitos ("CON 05/100"; "5.5" son 50 centavos); `WORDS` → "CON UN CENTAVO DE DÓLAR" / "CON CINCO CENTAVOS DE DÓLAR". Sin centavos no se agrega nada.
- En minúsculas, el nombre del país conserva sus mayúsculas: "dólares de los Estados Unidos de América".

## Fechas, horas y edades (DR-062, DR-072, FR-LET-03)

```ts
dateToWords("2026-03-15");                          // "quince de marzo de dos mil veintiséis"
dateToWords("2026-03-01", { firstDay: "primero" }); // "primero de marzo de dos mil veintiséis"
timeToWords(10, 30);                                 // "las diez horas y treinta minutos"
timeToWords(1, 0);                                   // "la una hora"
ageAt("1990-03-16", "2026-03-15");                   // 35
ageToWords("1990-03-16", "2026-03-16");              // "treinta y seis años"
```

- Fechas ISO `YYYY-MM-DD` validadas con el calendario real (años bisiestos), sin objetos `Date`, así que el resultado no depende de la zona horaria. El día 1 se lee "uno" (por defecto) o "primero"; los demás días van sin apócope ("veintiuno de marzo").
- Horas: "hora" es femenino ("la una hora", "las veintiuna horas"); los minutos van con apócope ("y un minuto", "y veintiún minutos"); 0 minutos se omite. `hh` 0–23 y `mm` 0–59.
- Edad (DR-062): años cumplidos a la fecha dada (la del otorgamiento). Quien nació un 29 de febrero cumple, en años no bisiestos, el 28 de febrero (por defecto, como el caso acordado del CSV) o el 1 de marzo con `leapBirthday: "MAR_1"`. La regla está abierta en OQ-026 y decide la fecha de la mayoría de edad. "un año", "cuarenta y un años".
- Una fecha imposible, una hora fuera de rango o una fecha anterior al nacimiento lanza `RangeError`.

## Documentos y folios (DR-073, DR-074, FR-LET-04)

```ts
digitsToWords("01234567-8");                     // "cero uno dos tres cuatro cinco seis siete guion ocho"
digitsToWords("A1234567");                       // "A uno dos tres cuatro cinco seis siete"
digitsToWords("1-2", { hyphenWord: "menos" });   // "uno menos dos"
folioToWords(22);                                // "VEINTIDÓS"
folioToWords(21);                                // "VEINTIUNO" (sin apócope)
```

- `digitsToWords` lee cada dígito, deletrea las letras en mayúscula y lee el guion con la palabra que configure el notario (`hyphenWord`, una o más palabras de letras; por defecto "guion", sin tilde según la Ortografía de 2010). Solo acepta dígitos, letras A–Z y guiones simples entre grupos; cualquier otra cosa lanza `RangeError`. El mensaje de error nunca repite el documento (es dato personal, docs/11).
- `folioToWords` escribe el folio en mayúsculas y sin apócope; un folio menor que 1 o no entero lanza `RangeError`.

## Casos de referencia (FR-LET-05)

`fixtures/num-letras/casos.csv` tiene los casos acordados con Luis (formato en `fixtures/num-letras/README.md`). `src/casos.test.ts` los recorre todos y exige el 100 %: cuenta cada fila del archivo y falla ante una función u opción desconocida, así que ninguna fila se salta en silencio.

**Si un caso parece incorrecto, no se modifica**: se anota en el documento ODD de la épica y se le pregunta a Luis.

## Cómo probar

```bash
pnpm --filter @psv/num-letras test           # casos de la ficha y de fixtures/num-letras/casos.csv,
                                             # propiedades fast-check de 5,000 casos; cobertura ≥ 95 %
FC_SEED=7 pnpm --filter @psv/num-letras test # otra semilla
```

Las propiedades incluyen una ida y vuelta: un intérprete de letras independiente, escrito en la prueba, reconstruye `n` desde `toWords(n)`.
