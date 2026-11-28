# E15 · Piloto con notarios

**Objetivo de la épica:** acompañar a 10–15 notarios piloto, medir las metas G-01..G-06 y decidir la puerta G3.
**Rama:** `feat/E15-piloto` · **Requisitos:** docs/01 metas, PRD §8 métricas

---

### E15-T01 — Materiales de incorporación
- **Objetivo:** guía rápida (Doc o PDF de 4 páginas) y guion de video corto (3 min): instalar, calibrar, primer instrumento, imprimir, enmendar.
- **Por qué:** adopción sin soporte intensivo.
- **Refs:** docs/10
- **Depende de:** E14-T08
- **Skills:** psv-frontend-react
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Guía revisada por Luis.
- **DoD específica:** —
- **Verificación:** revisión

### E15-T02 — Eventos de producto y comentarios
- **Objetivo:** eventos de PRD §8 sin contenido, widget "Enviar comentario" con captura opcional de pantalla sin datos (desactivada en editor), tabla de eventos agregados.
- **Por qué:** medir G-01..G-05.
- **Refs:** PRD §8, docs/11 Privacidad
- **Depende de:** E14-T08
- **Skills:** psv-backend-nestjs, psv-frontend-react, psv-security-privacy
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Ningún evento contiene texto de instrumentos ni datos de clientes (prueba).
  2. El comentario llega por correo a Luis con el inquilino y la versión.
- **DoD específica:** `security-reviewer`.
- **Verificación:** `pnpm --filter api test -- events`

### E15-T03 — Panel de métricas del piloto
- **Objetivo:** página de administración (solo Luis, rol de sistema) con métricas por inquilino: instrumentos, impresiones OK/fallidas, enmiendas, uso de plantillas, presupuestos.
- **Por qué:** decidir G3 con datos.
- **Refs:** docs/01 metas
- **Depende de:** E15-T02
- **Skills:** psv-frontend-react, psv-backend-nestjs
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Acceso denegado a cualquier usuario no administrador del sistema.
  2. Tasa de impresiones fallidas por desfase visible (G-01).
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep admin-metrics`

### E15-T04 — Ejecución del piloto y encuesta (Puerta G3)
- **Objetivo:** Luis incorpora a los notarios, Claude prepara la encuesta final (disposición a pagar, NPS, tiempo ahorrado) y el informe con datos del panel.
- **Por qué:** G-06, puerta G3.
- **Refs:** docs/14 G3
- **Depende de:** E15-T01, E15-T03
- **Skills:** psv-workflow
- **Tamaño:** S (para Claude) · **HUMANO:** sí
- **Criterios de aceptación:**
  1. Informe en `docs/release/piloto-informe.md` con métricas y resultado de la encuesta.
  2. Decisión G3 registrada.
- **DoD específica:** Engram `decision/gate-g3`.
- **Verificación:** revisión del informe
