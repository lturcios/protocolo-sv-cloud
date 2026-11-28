# E10 · Clientes, representaciones y comparecientes

**Objetivo de la épica:** registrar una vez a las personas y empresas, y reutilizar sus generales en los instrumentos con letras y edad correctas a la fecha de otorgamiento.
**Rama:** `feat/E10-clientes` · **Requisitos:** FR-CLI-01..05, DR-060..063, LR-030 · **Revisión:** `security-reviewer`, `notarial-reviewer`.

---

### E10-T01 — Modelo de clientes y búsqueda
- **Objetivo:** modelo `Client` + migración + RLS + índice trigram sobre `search_text` (normalizado sin tildes, minúsculas: nombres, documento, NIT).
- **Por qué:** FR-CLI-01, FR-CLI-02, FR-CLI-05.
- **Refs:** docs/05, FR-CLI-05
- **Depende de:** E05-T02
- **Skills:** psv-prisma-rls
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Búsqueda "perez" encuentra "Pérez"; búsqueda por los últimos 4 dígitos del DUI encuentra al cliente.
  2. Con 5,000 clientes sembrados, p95 de búsqueda ≤ 300 ms (prueba de integración con datos sintéticos).
  3. Prueba RLS.
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- clients.search`

### E10-T02 — Endpoints de clientes
- **Objetivo:** CRUD de persona natural y jurídica con validación (DUI con advertencia DR-060), borrado lógico.
- **Por qué:** FR-CLI-01/02.
- **Refs:** FR-CLI-01, FR-CLI-02, DR-060
- **Depende de:** E10-T01, E01-T04
- **Skills:** psv-backend-nestjs, psv-security-privacy
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. DUI con verificador inválido se guarda con `warnings:['DUI_CHECK_DIGIT']` (no bloquea).
  2. Persona jurídica requiere denominación; persona natural requiere nombres y apellidos.
  3. Logs sin documento ni NIT (prueba de redacción).
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- clients`

### E10-T03 — Representaciones y personerías
- **Objetivo:** modelo `Representation` + endpoints; texto de personería reutilizable.
- **Por qué:** FR-CLI-02, DR-063.
- **Refs:** DR-063
- **Depende de:** E10-T02
- **Skills:** psv-backend-nestjs
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Un representante puede tener varias representaciones (empresas distintas).
  2. Eliminar un cliente con representaciones activas pide confirmación (409 con detalle).
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- representations`

### E10-T04 — Comparecientes en el instrumento con snapshot
- **Objetivo:** modelo `Party` + endpoints en instrumento; `snapshot` de generales al agregar y al imprimir la primera cara; orden de comparecencia.
- **Por qué:** FR-CLI-03; cambios posteriores del cliente no alteran instrumentos.
- **Refs:** FR-CLI-03, docs/05
- **Depende de:** E10-T03, E06-T07
- **Skills:** psv-backend-nestjs
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Cambiar el domicilio del cliente no cambia el snapshot de un instrumento con caras impresas.
  2. En borrador, el snapshot se puede refrescar con un botón (endpoint `refresh-snapshot`).
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- parties`

### E10-T05 — Renderizador de generales
- **Objetivo:** `renderGenerales(party, {grantedAt, template})` en `@psv/domain` usando `@psv/num-letras` y la plantilla DR-061 editable.
- **Por qué:** FR-CLI-04, DR-061, DR-062.
- **Refs:** DR-061, DR-062, OQ-020
- **Depende de:** E10-T04, E02-T06
- **Skills:** psv-notarial-domain, psv-num-letras
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Para el cliente de prueba de `fixtures/clients/cliente-ejemplo.json` y fecha 2026-03-15, la salida coincide exactamente con el texto esperado del fixture.
  2. La edad usa la fecha de otorgamiento.
  3. Persona jurídica produce la fórmula con representante y personería.
- **DoD específica:** `notarial-reviewer`.
- **Verificación:** `pnpm --filter @psv/domain test -- generales`

### E10-T06 — Interfaz de clientes
- **Objetivo:** P-09 lista con búsqueda instantánea, formulario natural/jurídica, representaciones, historial de instrumentos.
- **Por qué:** US-07.
- **Refs:** docs/10 P-09
- **Depende de:** E10-T03, E07-T01
- **Skills:** psv-frontend-react
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Búsqueda con debounce 200 ms y resultados resaltados.
  2. Advertencia visible de DUI con verificador inválido.
  3. Responsive y axe sin serious/critical.
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep clients`

### E10-T07 — Supresión y anonimización
- **Objetivo:** eliminar cliente sin instrumentos impresos (borrado lógico + purga a 30 días por job) o anonimizar si está en instrumentos impresos (ficha anonimizada, snapshots intactos).
- **Por qué:** LR-030 derechos ARCO-POL; OQ-015.
- **Refs:** docs/11 Privacidad, OQ-015
- **Depende de:** E10-T04
- **Skills:** psv-security-privacy
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Anonimizar reemplaza nombres, documento, NIT, contactos por marcadores y mantiene `snapshot` en `Party`.
  2. La acción queda en bitácora sin datos personales.
- **DoD específica:** `security-reviewer`.
- **Verificación:** `pnpm --filter api test -- clients.privacy`

### E10-T08 — Insertar generales en el editor
- **Objetivo:** panel de comparecientes en el editor con botón "Insertar generales" (inserta texto resuelto o variable `{{comparecientes[n].generales}}` según preferencia).
- **Por qué:** US-07, FR-CLI-04.
- **Refs:** docs/10 P-05
- **Depende de:** E10-T05, E10-T06, E07-T06
- **Skills:** psv-frontend-react
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Insertar generales coloca el texto en el cursor y la vista de hoja se actualiza.
  2. Flujo 3 de docs/12 en verde.
- **DoD específica:** Engram `status/epics/E10`.
- **Verificación:** `pnpm -w e2e --grep generales`
