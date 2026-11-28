---
name: psv-num-letras
description: Conversión de números, montos en dólares, fechas, horas, edades, folios y documentos (DUI/NIT) a letras en español de El Salvador para instrumentos notariales (@psv/num-letras). Úsala en tareas de packages/num-letras o al insertar valores en letras.
---

# Números a letras (es-SV)

Reglas: `docs/07-DOMAIN-RULES.md` sección G (DR-070 a DR-074). Casos: `fixtures/num-letras/casos.csv` (deben pasar todos).

## API
```ts
toWords(n: number | bigint, opts?: { case?: 'upper' | 'lower'; gender?: 'm' | 'f'; apocope?: boolean }): string
moneyToWords(amount: string, opts?: { case?: 'upper'|'lower'; cents?: 'FRACTION' | 'WORDS'; currency?: 'USD' }): string
dateToWords(isoDate: string, opts?): string          // "quince de marzo de dos mil veintiséis"
timeToWords(hh: number, mm: number, opts?): string   // "las diez horas y treinta minutos"
ageToWords(birthISO: string, atISO: string, opts?): string // "treinta y cinco años"
digitsToWords(doc: string, opts?: { hyphenWord?: 'guion' | 'guión' }): string
folioToWords(n: number): string                      // "VEINTIDÓS"
```

## Detalles que fallan siempre
- 1 → "uno"; antes de sustantivo masculino "un" (`apocope: true`: "un dólar", "veintiún mil", "treinta y un mil").
- 21–29 en una palabra con tilde donde corresponde: veintidós, veintitrés, veintiséis; veintiún.
- 100 = "cien"; 101–199 = "ciento …". 500 "quinientos", 700 "setecientos", 900 "novecientos".
- 1,000 = "mil" (no "un mil"); 1,000,000 = "un millón"; 2,000,000 = "dos millones"; 1,000,000 de dólares = "UN MILLÓN DE DÓLARES" (con "de" cuando el millón es exacto).
- Femenino (`gender:'f'`) para "doscientas hojas", "una hora": "doscientas", "una".
- Hora 1 → "la una hora"; 0 minutos → omitir "y cero minutos".
- Año 2000 → "dos mil"; 2026 → "dos mil veintiséis".
- Centavos `FRACTION`: siempre dos dígitos ("CON 05/100"). `WORDS`: "CON CINCO CENTAVOS DE DÓLAR"; sin centavos → nada (configurable `"EXACTOS"`).
- Mayúsculas con tildes conservadas ("DÓLARES", "AMÉRICA", "VEINTIDÓS").

## Pruebas
- Tabla de casos + propiedad: `toWords(n)` nunca contiene dobles espacios ni termina en espacio, para n en [0, 10^12).
