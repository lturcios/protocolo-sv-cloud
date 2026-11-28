# E02 · Números, montos y fechas en letras (`@psv/num-letras`)

**Objetivo de la épica:** convertir con exactitud notarial números, montos en dólares, fechas, horas, edades, documentos y folios a letras en español de El Salvador.
**Rama:** `feat/E02-num-letras` · **Requisitos:** FR-LET-01..05, DR-070..074 · Puede hacerse en paralelo a E01/E03.

---

### E02-T01 — Enteros a letras
- **Objetivo:** `toWords(n)` para 0 ≤ n < 10^12 (number o bigint) en minúsculas/mayúsculas.
- **Por qué:** base de todas las conversiones (FR-LET-01).
- **Refs:** DR-070, skill psv-num-letras
- **Depende de:** E00-T03
- **Skills:** psv-num-letras, psv-testing
- **Tamaño:** M · **HUMANO:** no
- **Pasos sugeridos:** tablas de unidades/decenas/centenas; grupos de miles y millones; casos especiales 16–29, 100, 500/700/900.
- **Criterios de aceptación:**
  1. 0 → "cero"; 16 → "dieciséis"; 22 → "veintidós"; 100 → "cien"; 101 → "ciento uno"; 555 → "quinientos cincuenta y cinco"; 1000 → "mil"; 1001 → "mil uno"; 2000000 → "dos millones"; 1000000 → "un millón".
  2. Propiedad: sin dobles espacios, sin espacio final, para 5,000 aleatorios.
  3. Números negativos o ≥ 10^12 → `RangeError`.
- **DoD específica:** cobertura ≥ 95%.
- **Verificación:** `pnpm --filter @psv/num-letras test`

### E02-T02 — Apócope y género
- **Objetivo:** opciones `apocope` (un/veintiún/treinta y un) y `gender: 'f'` (una, doscientas).
- **Por qué:** "un dólar", "veintiún mil", "doscientas hojas" (DR-070).
- **Refs:** DR-070
- **Depende de:** E02-T01
- **Skills:** psv-num-letras
- **Tamaño:** S · **HUMANO:** no
- **Pasos sugeridos:** aplicar apócope también dentro de "mil" (21,000 → "veintiún mil" siempre, aun sin opción).
- **Criterios de aceptación:**
  1. 21000 → "veintiún mil"; 31000 → "treinta y un mil" (siempre).
  2. `toWords(1, {apocope:true})` → "un"; `toWords(21, {apocope:true})` → "veintiún".
  3. `toWords(200, {gender:'f'})` → "doscientas"; `toWords(1, {gender:'f'})` → "una".
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/num-letras test`

### E02-T03 — Montos en dólares
- **Objetivo:** `moneyToWords(amount: string, opts)` con formatos de centavos FRACTION y WORDS.
- **Por qué:** FR-LET-02.
- **Refs:** DR-071
- **Depende de:** E02-T02
- **Skills:** psv-num-letras, psv-calculations
- **Tamaño:** S · **HUMANO:** no
- **Pasos sugeridos:** parsear con `decimal.js`; rechazar más de 2 decimales.
- **Criterios de aceptación:**
  1. "25000.50" upper FRACTION → "VEINTICINCO MIL DÓLARES DE LOS ESTADOS UNIDOS DE AMÉRICA CON 50/100".
  2. "1.00" → "UN DÓLAR DE LOS ESTADOS UNIDOS DE AMÉRICA".
  3. "1000000" → "UN MILLÓN DE DÓLARES DE LOS ESTADOS UNIDOS DE AMÉRICA".
  4. "0.05" WORDS → "CERO DÓLARES DE LOS ESTADOS UNIDOS DE AMÉRICA CON CINCO CENTAVOS DE DÓLAR".
  5. "10.005" → error de validación.
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/num-letras test`

### E02-T04 — Fechas, horas y edades
- **Objetivo:** `dateToWords`, `timeToWords`, `ageToWords`.
- **Por qué:** FR-LET-03, DR-062.
- **Refs:** DR-062, DR-072
- **Depende de:** E02-T02
- **Skills:** psv-num-letras
- **Tamaño:** S · **HUMANO:** no
- **Pasos sugeridos:** edad con años cumplidos a la fecha dada; 29 de febrero cumple el 28 en años no bisiestos (documentar).
- **Criterios de aceptación:**
  1. "2026-03-15" → "quince de marzo de dos mil veintiséis"; "2026-03-01" → "uno de marzo de dos mil veintiséis" (opción `firstDay: 'uno' | 'primero'`, por defecto "uno").
  2. 10:30 → "las diez horas y treinta minutos"; 13:00 → "las trece horas"; 1:00 → "la una hora".
  3. Nacido 1990-03-16, a 2026-03-15 → "treinta y cinco años"; a 2026-03-16 → "treinta y seis años".
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/num-letras test`

### E02-T05 — Documentos y folios
- **Objetivo:** `digitsToWords` (DUI, NIT, pasaporte con letras) y `folioToWords`.
- **Por qué:** FR-LET-04, DR-073, DR-074.
- **Refs:** DR-073, DR-074
- **Depende de:** E02-T01
- **Skills:** psv-num-letras
- **Tamaño:** S · **HUMANO:** no
- **Pasos sugeridos:** letras de pasaporte se deletrean en mayúscula ("A", "B"); guion como palabra configurable.
- **Criterios de aceptación:**
  1. "01234567-8" → "cero uno dos tres cuatro cinco seis siete guion ocho".
  2. `folioToWords(22)` → "VEINTIDÓS"; `folioToWords(100)` → "CIEN".
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/num-letras test`

### E02-T06 — Casos de referencia y README
- **Objetivo:** prueba que recorre `fixtures/num-letras/casos.csv` (100% en verde) + README del paquete.
- **Por qué:** FR-LET-05; casos acordados con Luis.
- **Refs:** FR-LET-05
- **Depende de:** E02-T03, E02-T04, E02-T05
- **Skills:** psv-num-letras, psv-testing
- **Tamaño:** S · **HUMANO:** no
- **Pasos sugeridos:** parser CSV simple (función, entrada JSON, esperado).
- **Criterios de aceptación:**
  1. Todos los casos del CSV pasan.
  2. El README documenta la API y las opciones con ejemplos.
- **DoD específica:** si un caso del CSV parece incorrecto, no lo cambies: anótalo y pregunta a Luis.
- **Verificación:** `pnpm --filter @psv/num-letras test`
