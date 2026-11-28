# E01 · Dominio compartido (`@psv/domain`, `@psv/api-contract`)

**Objetivo de la épica:** modelar en código puro los conceptos notariales (posiciones, libros, plazos, documentos, errores) y el formato del documento que consumirá el motor, con reglas parametrizadas.
**Rama:** `feat/E01-dominio` · **Requisitos:** DR-001..DR-074, ADR-0007, ADR-0008

---

### E01-T01 — Tipos, enums y aritmética de posiciones
- **Objetivo:** `Side`, `Position`, `comparePositions`, `nextPosition`, `prevPosition`, `positionsBetween`, con salto de folios inutilizados.
- **Por qué:** todo el sistema razona en (folio, cara, renglón); una sola implementación evita discrepancias (DR-003).
- **Refs:** DR-003, DR-006, spec 06 §6.5
- **Depende de:** E00-T03
- **Skills:** psv-notarial-domain, psv-testing
- **Tamaño:** M · **HUMANO:** no
- **Pasos sugeridos:**
  1. `src/position.ts` con funciones puras que reciben `{lineCount: {FRENTE, VUELTO}, firstFolio, lastFolio, voidFolios}`.
  2. Propiedades fast-check: `prev(next(p)) = p`; orden total; `next` nunca devuelve un folio inutilizado.
- **Criterios de aceptación:**
  1. `nextPosition({folio:1, side:'FRENTE', line:lineCount})` devuelve `{folio:1, side:'VUELTO', line:1}`.
  2. `nextPosition({folio:3, side:'VUELTO', line:lineCount})` con folio 4 inutilizado devuelve `{folio:5, side:'FRENTE', line:1}`.
  3. Pasar el último renglón del último folio devuelve `null` (sin hojas).
  4. Propiedades con 500 casos en verde.
- **DoD específica:** cobertura ≥ 90%.
- **Verificación:** `pnpm --filter @psv/domain test`

### E01-T02 — Parámetros de reglas legales
- **Objetivo:** `src/rules/rule-params.ts` con los parámetros de la skill psv-notarial-domain y `getRuleParam(key, asOf, overrides?)`.
- **Por qué:** ADR-0008; los plazos y mínimos cambian y algunos no están confirmados.
- **Refs:** ADR-0008, DR-001, DR-010..013, DR-020
- **Depende de:** E01-T01
- **Skills:** psv-notarial-domain
- **Tamaño:** S · **HUMANO:** no
- **Pasos sugeridos:** esquema zod del parámetro; resolución por `effectiveFrom/effectiveTo`; overrides (vendrán de BD en E05).
- **Criterios de aceptación:**
  1. Cada parámetro tiene `sourceRef` y `verified`.
  2. `getRuleParam` con una fecha anterior a `effectiveFrom` de un override usa el valor por defecto.
  3. Un parámetro inexistente lanza `DomainError('PSV-RULE-001')`.
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/domain test`

### E01-T03 — Cálculo de plazos del libro
- **Objetivo:** `computeBookDeadlines({authorizedAt, exhaustedAt?, clock})` → `{lastDayToAuthorize, digitalDeliveryDue, testimonyWindowEnd, certainty}`.
- **Por qué:** FR-BOOK-01 CA3 y FR-DL-01.
- **Refs:** DR-010, DR-011, DR-012, OQ-001, OQ-007, OQ-009, RG-03
- **Depende de:** E01-T02
- **Skills:** psv-notarial-domain, psv-testing
- **Tamaño:** M · **HUMANO:** no
- **Pasos sugeridos:**
  1. Fechas como `YYYY-MM-DD` en zona America/El_Salvador; usar `date-fns`.
  2. `dayType: 'BUSINESS'` excluye sábados y domingos (feriados: lista vacía configurable; anotar como mejora).
  3. Entrega digital: 15 días desde `min(exhaustedAt, fin de vigencia)`.
- **Criterios de aceptación:**
  1. Libro autorizado 2026-09-21 con regla `DAY_BEFORE_ANNIVERSARY` → último día 2027-09-20; con `ANNIVERSARY` → 2027-09-21.
  2. Libro agotado 2027-03-10 → entrega digital 2027-03-25 con `CALENDAR`.
  3. Autorizado 2028-02-29 con `DAY_BEFORE_ANNIVERSARY` → último día 2029-02-27 (aniversario normalizado al 28 de febrero; documentar).
  4. El resultado incluye `certainty: 'VERIFIED' | 'UNVERIFIED'` según los parámetros usados.
- **DoD específica:** nota en docs/07 si se decide algún caso borde.
- **Verificación:** `pnpm --filter @psv/domain test`

### E01-T04 — Validación de DUI y generador de pruebas
- **Objetivo:** `isValidDui`, `formatDui`, `normalizeDui`, y `@psv/domain/testing` → `fakeDui(seed)`.
- **Por qué:** FR-CLI-01 CA1; datos de prueba realistas sin personas reales.
- **Refs:** DR-060
- **Depende de:** E01-T01
- **Skills:** psv-notarial-domain, psv-testing
- **Tamaño:** S · **HUMANO:** no
- **Pasos sugeridos:** algoritmo de DR-060; propiedad: todo `fakeDui` es válido; alterar un dígito lo invalida.
- **Criterios de aceptación:**
  1. `normalizeDui('012345678')` → `'01234567-8'`.
  2. Propiedades en verde (500 casos).
  3. ~~`isValidDui('00000000-0')` → `true` según el algoritmo (suma 0 → verificador 0).~~ Reescrito por Luis el 2026-11-28 (odd/tasks/E01-dominio.md L27, S16): `isValidDui('00000000-0')` → `false` (el número 00000000 nunca se emitió); `isValidDui('00000001-8')` → `true`.
- **DoD específica:** advertencia en docs/07 de que el algoritmo se valida con 5 DUI reales anonimizados cuando Luis pueda (no bloquea).
- **Verificación:** `pnpm --filter @psv/domain test`

### E01-T05 — Catálogo de errores de dominio
- **Objetivo:** `DomainError` y `errors.ts` con códigos `PSV-<AREA>-<NNN>`, clave i18n y estado HTTP sugerido.
- **Por qué:** errores consistentes en API y web (docs/17).
- **Refs:** docs/17
- **Depende de:** E01-T01
- **Skills:** psv-backend-nestjs
- **Tamaño:** S · **HUMANO:** no
- **Pasos sugeridos:** áreas iniciales: AUTH, BOOK, SHEET, INSTR, LINE, PRT, AMD, CLI, TPL, CALC, RULE, AUD.
- **Criterios de aceptación:**
  1. Códigos únicos (prueba que lo comprueba).
  2. Cada código tiene `httpStatus` e `i18nKey`.
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/domain test`

### E01-T06 — Documento resuelto: conversión ProseMirror → ResolvedDoc
- **Objetivo:** tipos `ResolvedDoc` (spec 06 §3) y `pmToResolvedDoc(pmJson)` + `normalizeText` (spec §3, pasos 1–5) + `toPlainText(resolved)` con mapa de offsets.
- **Por qué:** el motor consume `ResolvedDoc`; los offsets `src` dependen de esta normalización.
- **Refs:** spec 06 §3, FR-LAY-08
- **Depende de:** E01-T01
- **Skills:** psv-layout-engine, psv-testing
- **Tamaño:** M · **HUMANO:** no
- **Pasos sugeridos:**
  1. Soportar nodos `doc`, `paragraph`, `text` (marks bold/italic/underline/upper), `hardBreak`; rechazar otros con error claro.
  2. Mapa bidireccional posición ProseMirror ↔ offset de texto plano (necesario en E07-T09).
- **Criterios de aceptación:**
  1. Espacios múltiples, tabs y NBSP se normalizan según spec.
  2. Marca `upper` produce mayúsculas con `es-SV` (ñ → Ñ, á → Á).
  3. `mapPmToPlain(mapPlainToPm(o)) = o` para todo offset válido (propiedad).
  4. Un nodo no soportado (p. ej. `table`) produce `DomainError('PSV-INSTR-010')`.
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/domain test`

### E01-T07 — Paquete `@psv/api-contract`
- **Objetivo:** esquemas zod compartidos base (paginación, errores, ids, fechas, Position, Typography, SheetGeometry, PrinterOffsets).
- **Por qué:** una sola definición para API y web.
- **Refs:** docs/04, skill psv-backend-nestjs
- **Depende de:** E01-T01
- **Skills:** psv-backend-nestjs
- **Tamaño:** S · **HUMANO:** no
- **Pasos sugeridos:** exportar tipos inferidos; rangos de Typography (8–16 pt paso 0.5) y PrinterOffsets (FR-PRN-01).
- **Criterios de aceptación:**
  1. `Typography.parse({sizePt: 8.25, …})` falla; `8.5` pasa.
  2. `PrinterOffsets` rechaza `scaleX = 1.06`.
- **DoD específica:** —
- **Verificación:** `pnpm --filter @psv/api-contract test`
