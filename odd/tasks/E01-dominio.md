# E01 · Dominio compartido (`@psv/domain`, `@psv/api-contract`)

Documento ODD (Gentle-AI). Ruta: `odd/tasks/E01-dominio.md` · Espejo Engram: `odd/E01-dominio/tasks`
Rama: `feat/E01-dominio` (desde la punta de `feat/E00-fundaciones`, b6555cb) · Ficha: `backlog/epics/E01-dominio.md` · Runner de pruebas: Vitest + fast-check vía `pnpm --filter @psv/domain test`

## Specs

- S1 [E01-T01] `nextPosition({folio:1, side:'FRENTE', line:lineCount})` devuelve `{folio:1, side:'VUELTO', line:1}`.
- S2 [E01-T01] `nextPosition({folio:3, side:'VUELTO', line:lineCount})` con folio 4 inutilizado devuelve `{folio:5, side:'FRENTE', line:1}`.
- S3 [E01-T01] Pasar el último renglón del último folio devuelve `null` (sin hojas).
- S4 [E01-T01] Propiedades con 500 casos en verde.
- S5 [E01-T01] DoD específica: cobertura ≥ 90%.

## Tasks

- [x] E01-T01 · S1-S5 · ruta: packages/domain (inline) · commit: e46035a

## Log

- L1 **Objetivo de la épica:** modelar en código puro los conceptos notariales (posiciones, libros, plazos, documentos, errores) y el formato del documento que consumirá el motor, con reglas parametrizadas. **Rama:** `feat/E01-dominio` · **Requisitos:** DR-001..DR-074, ADR-0007, ADR-0008
- L2 2026-11-28 E01-T01 tarea original: "Objetivo: `Side`, `Position`, `comparePositions`, `nextPosition`, `prevPosition`, `positionsBetween`, con salto de folios inutilizados. Por qué: todo el sistema razona en (folio, cara, renglón); una sola implementación evita discrepancias (DR-003). Refs: DR-003, DR-006, spec 06 §6.5. Pasos sugeridos: 1. `src/position.ts` con funciones puras que reciben `{lineCount: {FRENTE, VUELTO}, firstFolio, lastFolio, voidFolios}`. 2. Propiedades fast-check: `prev(next(p)) = p`; orden total; `next` nunca devuelve un folio inutilizado. Verificación: `pnpm --filter @psv/domain test`"
- L3 2026-11-28 E01-T01 decisiones: (a) spec 06 §6.5 dice que el motor devuelve folios virtuales (`lastFolio + k`, `virtual: true`) al agotarse el libro; eso es responsabilidad del motor (E03-T08). La aritmética de dominio devuelve `null` (S3) y el motor decide cómo marcar los renglones faltantes. (b) Entradas inválidas (posición fuera del libro, en folio inutilizado, renglón fuera de rango; libro mal formado) lanzan `RangeError`; el catálogo `DomainError` llega en E01-T05 y podrá envolverlas. (c) `fast-check` (aprobado en docs/04 §5, Pruebas) fijado en 4.10.2: 4.11.0 tiene 7 días; se prefiere una versión con más de dos semanas publicada. (d) Se agregan `firstPosition`/`lastPosition` como ayudas mínimas para `positionsBetween` y las propiedades.
- L4 2026-11-28 E01-T01 RED: `pnpm --filter @psv/domain test` con stubs que devuelven 0/null/[] → 29 failed | 8 passed (37); las 8 coinciden por azar con el stub (S3 null, rango vacío, comparación de iguales).
- L5 2026-11-28 E01-T01 GREEN: implementación en `packages/domain/src/position.ts` → 36 passed, 1 failed: la propiedad de orden total comparaba `-Math.sign(0)` (= -0) con `toBe` (Object.is). Defecto de la prueba, no del código; se cambió a suma de signos = 0. Luego 37 passed. Cobertura: líneas 100 % (54/54), ramas 100 % (51/51). `FC_SEED=7` → 37 passed.
- L6 2026-11-28 E01-T01 VERIFY: `pnpm -w verify` → 16/16 tareas (incluye lint con ESLint, dependency-cruiser, Prettier y la guardia legal); `pnpm audit --prod --audit-level high` → sin vulnerabilidades. S1 CUMPLE (test "S1: moves from the last FRENTE line…") · S2 CUMPLE (test "S2: skips a void folio…") · S3 CUMPLE (test "S3: returns null…") · S4 CUMPLE (5 propiedades fast-check, numRuns 500, semilla FC_SEED ?? 42) · S5 CUMPLE (100 % ≥ 90 %, umbral en vitest.config.ts).
- L7 2026-11-28 E01-T01 DONE: commit e46035a. Tamaño M, no cierra épica: sin dod-verifier según CLAUDE.md §5 paso 7.
