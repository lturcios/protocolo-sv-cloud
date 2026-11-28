# E13 · Plazos, alertas, cierre e índice

**Objetivo de la épica:** que el notario nunca pierda un plazo y que el cierre del libro (índice, razón, datos para la CSJ) salga en minutos.
**Rama:** `feat/E13-plazos` · **Requisitos:** FR-DL-01..03, FR-IDX-01..03, DR-005, DR-010..013, DR-030/031

---

### E13-T01 — Servicio de plazos
- **Objetivo:** `DeadlinesService` que expone por libro las fechas de `computeBookDeadlines` con overrides de BD y certeza.
- **Por qué:** FR-DL-01.
- **Refs:** FR-DL-01, E01-T03, E05-T10
- **Depende de:** E06-T06, E05-T10
- **Skills:** psv-backend-nestjs, psv-notarial-domain
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. El panel (E06-T04) usa este servicio (sin duplicar lógica).
  2. Cambiar un override cambia las fechas devueltas.
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- deadlines`

### E13-T02 — Alertas programadas por correo
- **Objetivo:** modelo `DeadlineAlert` + migración + RLS; job diario 07:00 hora SV (`app_system` lista libros; procesa por inquilino) que envía correos a 30/15/7/3/1 días; idempotente por `(book, kind, offset, channel)`.
- **Por qué:** FR-DL-02.
- **Refs:** FR-DL-02, skill psv-backend-nestjs §Colas
- **Depende de:** E13-T01
- **Skills:** psv-backend-nestjs, psv-prisma-rls
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Con reloj fijo a 7 días del vencimiento, se envía un correo (Mailpit) y no se reenvía al re-ejecutar el job.
  2. El correo incluye fecha, fuente y certeza ("pendiente de verificación" cuando aplique).
  3. El rol `app_system` solo puede leer lo necesario (prueba de permisos).
- **DoD específica:** `security-reviewer`.
- **Verificación:** `pnpm --filter worker test -- alerts`

### E13-T03 — Alertas en la interfaz
- **Objetivo:** lista de alertas en el Panel y en el detalle del libro; preferencia para activar WhatsApp (oculto si no hay proveedor configurado).
- **Por qué:** FR-DL-02, FR-DL-03.
- **Refs:** docs/10 P-03
- **Depende de:** E13-T02, E07-T03
- **Skills:** psv-frontend-react
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Flujo 5 de docs/12 en verde.
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep alerts`

### E13-T04 — Índice del libro y borrador de razón de cierre
- **Objetivo:** `GET /books/:id/index` (JSON y PDF modo documento) y `GET /books/:id/closing-draft` con plantilla DR-031 editable (folios usados, instrumentos, inutilizadas, lugar y fecha en letras).
- **Por qué:** FR-IDX-01, FR-IDX-02.
- **Refs:** FR-IDX-01, FR-IDX-02, OQ-010, OQ-011
- **Depende de:** E08-T05, E04-T07
- **Skills:** psv-backend-nestjs, psv-notarial-domain, psv-num-letras
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. El índice lista instrumentos en orden con folios inicio–fin y comparecientes.
  2. El borrador de cierre menciona hojas inutilizadas con su folio.
  3. La plantilla se edita en Ajustes > Razones y queda marcada `verified:false`.
- **DoD específica:** `notarial-reviewer`.
- **Verificación:** `pnpm --filter api test -- closing`

### E13-T05 — Datos para el índice electrónico de la CSJ
- **Objetivo:** vista con, por instrumento, cada campo y botón "Copiar" (FR-IDX-03), campos según OQ-006 (por defecto: número, fecha, tipo, otorgantes, folios).
- **Por qué:** ahorra tiempo en el EEUA / Notariado Móvil.
- **Refs:** FR-IDX-03, OQ-006
- **Depende de:** E13-T04
- **Skills:** psv-frontend-react
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. "Copiar" pone el valor en el portapapeles y muestra confirmación.
  2. La lista de campos es configurable por datos (para ajustarla cuando se resuelva OQ-006).
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep csj-index`

### E13-T06 — Lista de cierre y marcar entregado
- **Objetivo:** checklist de cierre (razón firmada, encuadernado y empastado DR-005, escaneo 200 dpi y firma electrónica DR-013 como pasos informativos con enlace a la fuente) y acción "Marcar como entregado" con fecha.
- **Por qué:** acompañar el proceso real hasta la V2 (Paquete Corte).
- **Refs:** DR-005, DR-013, LR-005, FR-BOOK-05
- **Depende de:** E13-T04
- **Skills:** psv-frontend-react, psv-notarial-domain
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Los textos citan LR-005 sin prometer cumplimiento.
  2. Marcar entregado cambia el estado a `ENTREGADO` y detiene las alertas de entrega.
- **DoD específica:** Engram `status/epics/E13`.
- **Verificación:** `pnpm -w e2e --grep closing-checklist`
