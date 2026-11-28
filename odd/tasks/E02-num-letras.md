# E02 · Números, montos y fechas en letras (`@psv/num-letras`)

Documento ODD (Gentle-AI). Ruta: `odd/tasks/E02-num-letras.md` · Espejo Engram: `odd/E02-num-letras/tasks`
Rama: `feat/E02-num-letras` (desde `main` 0ff8a9a) · Ficha: `backlog/epics/E02-num-letras.md` · Runner de pruebas: Vitest + fast-check vía `pnpm --filter @psv/num-letras test`

## Specs

- S1 [E02-T01] 0 → "cero"; 16 → "dieciséis"; 22 → "veintidós"; 100 → "cien"; 101 → "ciento uno"; 555 → "quinientos cincuenta y cinco"; 1000 → "mil"; 1001 → "mil uno"; 2000000 → "dos millones"; 1000000 → "un millón".
- S2 [E02-T01] Propiedad: sin dobles espacios, sin espacio final, para 5,000 aleatorios.
- S3 [E02-T01] Números negativos o ≥ 10^12 → `RangeError`.
- S4 [E02-T01] DoD específica: cobertura ≥ 95%.

## Tasks

- [x] E02-T01 · S1-S4 · ruta: packages/num-letras (inline) · commit: 0769e7b

## Log

- L1 **Objetivo de la épica:** convertir con exactitud notarial números, montos en dólares, fechas, horas, edades, documentos y folios a letras en español de El Salvador. **Rama:** `feat/E02-num-letras` · **Requisitos:** FR-LET-01..05, DR-070..074 · Puede hacerse en paralelo a E01/E03.
- L2 2026-11-28 Antes de E02-T01, a pedido de Luis ("con respecto al .gitignore con .atl/ incluyelo como un commit chore aparte"): commit 749ab15 `chore(repo): ignore local gentle-ai .atl directory [E00-T01]` (ID de la tarea que creó el `.gitignore`).
- L3 2026-11-28 E02-T01 tarea original: "Objetivo: `toWords(n)` para 0 ≤ n < 10^12 (number o bigint) en minúsculas/mayúsculas. Por qué: base de todas las conversiones (FR-LET-01). Refs: DR-070, skill psv-num-letras. Pasos sugeridos: tablas de unidades/decenas/centenas; grupos de miles y millones; casos especiales 16–29, 100, 500/700/900. Verificación: `pnpm --filter @psv/num-letras test`"
- L4 2026-11-28 E02-T01 decisiones: (a) Alcance: `toWords(n, { case })`; las opciones `apocope` y `gender` son de E02-T02. El apócope obligatorio ante "mil" y "millón/millones" (DR-070: "veintiún mil", "ciento un mil", "un millón", "veintiún millones") sí es parte de T01, porque el CSV lo espera sin opciones. (b) Se prueban las filas `toWords` de `fixtures/num-letras/casos.csv` sin opciones o con `case`; T02 cubre las de `apocope`/`gender` y E02-T06 corre el CSV completo. (c) Un `number` no entero, `NaN` o infinito también lanza `RangeError`. (d) Además de S2, una propiedad de ida y vuelta: un intérprete de letras escrito en la prueba reconstruye `n` desde `toWords(n)` para 5,000 valores, lo que comprueba la agrupación de miles y millones en todo el rango. (e) Mayúsculas con `toLocaleUpperCase('es-SV')`, que conserva tildes ("VEINTIDÓS"). (f) Cobertura 95 % (NFR-MAINT-01: num-letras 95 %).
- L5 2026-11-28 E02-T01 RED: `pnpm --filter @psv/num-letras test` con `toWords` vacío → 62 failed | 2 passed (64); las 2 que pasan comparan dos resultados vacíos (mayúsculas y bigint).
- L6 2026-11-28 E02-T01 GREEN: `src/to-words.ts` (tablas 0–29, decenas, centenas; grupos de miles y millones; "un" obligatorio ante mil/millón) → 64 passed con semillas 42 y 7; líneas 100 % (43/43), ramas 92,85 %; typecheck limpio. @types/node 22.20.7 como devDependency para leer el CSV en la prueba.
- L7 2026-11-28 E02-T01 VERIFY: `pnpm -w verify` → 21/21 tareas; audit sin vulnerabilidades. S1 CUMPLE (10 tests "S1: …") · S2 CUMPLE (propiedad "S2: never has double spaces…", 5,000 casos, más ida y vuelta con un intérprete independiente) · S3 CUMPLE (tests "S3: rejects …" con number y bigint) · S4 CUMPLE (100 % ≥ 95 %). Las 34 filas `toWords` del CSV sin opciones (33) o con `case` (1) pasan; las 5 de apocope/gender quedan para E02-T02. DONE: commit 0769e7b. Tamaño M: sin dod-verifier.
