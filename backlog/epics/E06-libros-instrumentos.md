# E06 · Perfiles de hoja, libros de protocolo e instrumentos (API)

**Objetivo de la épica:** modelar y exponer por API los perfiles de hoja, los libros con sus hojas y plazos, y los instrumentos con su documento, versiones y renglones maquetados en borrador.
**Rama:** `feat/E06-libros` · **Requisitos:** FR-SHEET-01..03, FR-BOOK-01..06, FR-EDIT-01, FR-EDIT-05..08, FR-LINE-01..02, DR-001..017

---

### E06-T01 — Incorporar las medidas reales al perfil de hoja del sistema
- **Objetivo:** actualizar `fixtures/sheet-profiles/protocolo-sv-default.json` con las medidas de E00-T10 (promedios), imagen de fondo procesada (`frente.webp`, `vuelto.webp` a 150 dpi, tonos suaves) y `verified: true` si la tolerancia ≤ 0.5 mm.
- **Por qué:** FR-SHEET-01; fidelidad real.
- **Refs:** OQ-017, spec 06 §4
- **Depende de:** E00-T10
- **Skills:** psv-notarial-domain, psv-layout-engine
- **Tamaño:** S · **HUMANO:** no (usa los datos de Luis)
- **Criterios de aceptación:**
  1. El JSON valida contra el esquema `SheetGeometry` de `@psv/api-contract`.
  2. Golden de E03 regenerados con aprobación y nueva justificación en el Log (cambian las coordenadas, no el algoritmo: no sube `ENGINE_VERSION`).
  3. OQ-017 marcada Resuelta con fecha y fuente.
- **DoD específica:** si las medidas indican renglones con interlineado irregular, usar `baselinesMm`.
- **Verificación:** `pnpm --filter @psv/layout-engine test:golden`

### E06-T02 — Perfiles de hoja (modelo, seed y endpoints)
- **Objetivo:** modelo `SheetProfile` + migración + RLS (lectura de sistema) + seed del perfil del sistema + `GET /sheet-profiles`, `POST /sheet-profiles/:id/duplicate`, `PUT /sheet-profiles/:id` (crea versión si está en uso).
- **Por qué:** FR-SHEET-01..03.
- **Refs:** FR-SHEET-01..03, docs/05
- **Depende de:** E05-T02, E06-T01
- **Skills:** psv-prisma-rls, psv-backend-nestjs
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. El perfil del sistema es visible para todos y no editable (403).
  2. Duplicar crea un perfil propio editable.
  3. Editar un perfil usado por un libro crea `version+1` y el libro conserva la versión anterior.
  4. Respuesta incluye `verified`; si es `false`, la API añade `warnings:['PROVISIONAL_MEASURES']`.
- **DoD específica:** prueba RLS para la tabla.
- **Verificación:** `pnpm --filter api test -- sheet-profiles`

### E06-T03 — Crear libro de protocolo con sus hojas
- **Objetivo:** modelos `ProtocolBook`, `Sheet` + migración + RLS; `POST /books` genera hojas con `folioWords` (de `@psv/num-letras`) y `expiresAt` (de `computeBookDeadlines`).
- **Por qué:** FR-BOOK-01.
- **Refs:** FR-BOOK-01, DR-001, DR-002, DR-010
- **Depende de:** E06-T02, E01-T03, E02-T05
- **Skills:** psv-backend-nestjs, psv-notarial-domain, psv-prisma-rls
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. `sheetCount < 25` → 422 con el mensaje exacto de FR-BOOK-01 CA1.
  2. Se crean N hojas `LIBRE` con folio 1..N y `folioWords` correcto (folio 22 → "VEINTIDÓS").
  3. Número de libro duplicado en el inquilino → 409.
  4. `expiresAt` coincide con `computeBookDeadlines`.
  5. Bitácora registra la creación.
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- books`

### E06-T04 — Panel del libro
- **Objetivo:** `GET /books/:id/panel` → hojas usadas/total, último fin, siguiente inicio (respetando renglones reservados), días para vencer, plazos con certeza, conteo por estado de hoja.
- **Por qué:** FR-BOOK-02; la pantalla más usada.
- **Refs:** FR-BOOK-02, DR-020, FR-DL-01
- **Depende de:** E06-T03
- **Skills:** psv-backend-nestjs, psv-notarial-domain
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Libro sin instrumentos → siguiente inicio `{folio:1, FRENTE, line:1}`.
  2. Con un instrumento que termina en `{3, VUELTO, 14}` → siguiente `{3, VUELTO, 15}`.
  3. Si el siguiente cae en folio inutilizado, se salta.
  4. Incluye `deadlines` con `certainty`.
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- books.panel`

### E06-T05 — Agregar hojas e inutilizar hojas
- **Objetivo:** `POST /books/:id/sheets` (agregar N al final) y `POST /books/:id/sheets/:folio/void` (motivo obligatorio).
- **Por qué:** FR-BOOK-03, FR-BOOK-06, DR-004, DR-006.
- **Refs:** FR-BOOK-03, FR-BOOK-06
- **Depende de:** E06-T03
- **Skills:** psv-backend-nestjs, psv-notarial-domain
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Agregar 5 hojas a un libro de 25 crea folios 26–30 `LIBRE`.
  2. Inutilizar una hoja `USADA` o con renglones congelados → 409.
  3. Una hoja `INUTILIZADA` no puede volver a `LIBRE` (no existe endpoint; prueba de servicio).
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- books.sheets`

### E06-T06 — Estados del libro y job de vencimiento
- **Objetivo:** transiciones de FR-BOOK-05 (`AGOTADO` automático al usar la última hoja, `VENCIDO` por job diario 00:05 hora SV, `CERRADO`, `ENTREGADO` manual) y bloqueo de nuevos instrumentos (FR-BOOK-04).
- **Por qué:** FR-BOOK-04/05.
- **Refs:** FR-BOOK-04, FR-BOOK-05, DR-010
- **Depende de:** E06-T04
- **Skills:** psv-backend-nestjs
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Con `Clock` en el día siguiente al último día, el job marca `VENCIDO`.
  2. Crear instrumento en libro `VENCIDO` → 409 `PSV-BOOK-004` con motivo.
  3. Transiciones inválidas (p. ej. `ENTREGADO → ABIERTO`) rechazadas.
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- books.status`

### E06-T07 — Instrumentos: crear, listar, editar metadatos, eliminar borrador
- **Objetivo:** modelo `Instrument` + migración + RLS; endpoints CRUD; número correlativo; posición de inicio por defecto = siguiente del panel.
- **Por qué:** FR-EDIT-01, FR-EDIT-05, DR-015.
- **Refs:** FR-EDIT-01, FR-EDIT-05, DR-015
- **Depende de:** E06-T06
- **Skills:** psv-backend-nestjs, psv-notarial-domain
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Dos creaciones concurrentes no repiten número (prueba con `Promise.all`; usar bloqueo `SELECT … FOR UPDATE` del libro).
  2. Eliminar un borrador que no es el último → 409; si es el último, el número se libera.
  3. Filtros de lista: libro, estado, tipo, rango de fechas, texto en título.
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- instruments`

### E06-T08 — Documento, versiones, maquetación en servidor y renglones DRAFT
- **Objetivo:** `PUT /instruments/:id/doc` con control optimista (`docVersion`), guarda versión (máx. 50), resuelve el documento, maqueta con `@psv/layout-engine` en el servidor, reemplaza renglones `DRAFT` (`InstrumentLine` + migración + RLS + trigger de inmutabilidad), guarda `layoutHash` y compara con el hash enviado por el cliente.
- **Por qué:** FR-EDIT-06..08, FR-LINE-01..02, ADR-0006.
- **Refs:** FR-EDIT-06, FR-EDIT-07, FR-EDIT-08, FR-LINE-01, FR-LINE-02, docs/04 §3.1
- **Depende de:** E06-T07, E03-T09
- **Skills:** psv-backend-nestjs, psv-prisma-rls, psv-layout-engine
- **Tamaño:** L · **HUMANO:** no
- **Criterios de aceptación:**
  1. `docVersion` desactualizado → 409 con la versión actual.
  2. Tras guardar, los renglones DRAFT en BD coinciden 1:1 con el `LayoutResult` del servidor (folio, cara, renglón, texto).
  3. Renglones FROZEN no se tocan y el documento no puede cambiar texto que caiga en caras congeladas (409 `PSV-INSTR-020`).
  4. Si el `layoutHash` del cliente difiere del del servidor se registra advertencia con ambos hashes y `engineVersion` (sin fallar).
  5. Se conservan como máximo 50 versiones; `GET /instruments/:id/versions` y `POST …/versions/:vid/restore` funcionan.
  6. Trigger: UPDATE/DELETE sobre renglón FROZEN falla (`PSV-LINE-001`).
- **DoD específica:** `dod-verifier` (tamaño L).
- **Verificación:** `pnpm --filter api test -- instruments.doc`

### E06-T09 — Instrumento suspendido
- **Objetivo:** `POST /instruments/:id/suspend` con razón desde plantilla configurable (DR-017), estado `SUSPENDIDO`, el siguiente instrumento empieza después de su último renglón.
- **Por qué:** DR-017.
- **Refs:** DR-017, OQ-012
- **Depende de:** E06-T08, E08-T05
- **Skills:** psv-notarial-domain
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Suspender un instrumento sin caras impresas → 409 (no tiene sentido suspender lo no impreso; se elimina).
  2. Tras suspender, el panel calcula el siguiente inicio después de su último renglón (incluida la razón).
- **DoD específica:** texto de razón por defecto vacío con variables; marcado `verified:false`.
- **Verificación:** `pnpm --filter api test -- instruments.suspend`
