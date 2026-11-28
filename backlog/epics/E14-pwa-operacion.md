# E14 · PWA, exportación, respaldo, observabilidad y despliegue

**Objetivo de la épica:** dejar el MVP listo para el piloto: instalable, con reimpresión sin conexión, exportación total, respaldo probado, monitoreo y despliegue documentado en el VPS de Luis.
**Rama:** `feat/E14-operacion` · **Requisitos:** FR-PWA-01..03, FR-BAK-01..03, NFR-REL-01..02, docs/13 Nivel 3

---

### E14-T01 — PWA instalable
- **Objetivo:** manifest, íconos, service worker (`vite-plugin-pwa`, `injectManifest`), aviso de nueva versión.
- **Por qué:** FR-PWA-01.
- **Refs:** skill psv-frontend-react §PWA
- **Depende de:** E07-T11
- **Skills:** psv-frontend-react
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Lighthouse PWA "instalable" en verde (o verificación equivalente con Playwright).
  2. Nueva versión desplegada muestra "Hay una actualización · Recargar".
- **DoD específica:** —
- **Verificación:** `pnpm -w e2e --grep pwa`

### E14-T02 — Modo sin conexión y reimpresión
- **Objetivo:** caché de instrumentos visitados (7 días) con renglones congelados; generar PDF de cara congelada o parche en el navegador; editor en solo lectura sin conexión.
- **Por qué:** FR-PWA-02, FR-PWA-03.
- **Refs:** FR-PWA-02, E04-T05
- **Depende de:** E14-T01, E08-T05
- **Skills:** psv-frontend-react, psv-pdf-print
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Flujo 6 de docs/12: sha256 del PDF sin conexión = el del servidor.
  2. Sin conexión aparece la franja "Sin conexión: solo lectura e impresión".
- **DoD específica:** `layout-qa`.
- **Verificación:** `pnpm -w e2e --grep offline`

### E14-T03 — Exportación total del inquilino
- **Objetivo:** job `export-tenant` → ZIP con JSON de entidades + PDF de cada instrumento (desde renglones) + índice; reautenticación; enlace 24 h.
- **Por qué:** FR-BAK-03, US-13.
- **Refs:** FR-BAK-03, docs/11
- **Depende de:** E13-T04, E10-T07
- **Skills:** psv-backend-nestjs, psv-security-privacy
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. El ZIP contiene todas las entidades del inquilino y ninguna de otro (prueba con 2 inquilinos).
  2. Sin reautenticación reciente → 401 con motivo.
- **DoD específica:** `security-reviewer`.
- **Verificación:** `pnpm --filter worker test -- export`

### E14-T04 — Respaldo y restauración
- **Objetivo:** scripts `infra/backup/backup.sh` (pg_dump cifrado + objetos MinIO con restic), `restore.sh`, retención 7/4/6, y runbook `docs/runbooks/respaldo.md`; simulacro en local con docker.
- **Por qué:** FR-BAK-01/02, NFR-REL-02.
- **Refs:** FR-BAK-01, FR-BAK-02
- **Depende de:** E06-T08
- **Skills:** psv-security-privacy
- **Tamaño:** M · **HUMANO:** sí (ejecución del simulacro en el VPS)
- **Criterios de aceptación:**
  1. Simulacro local: respaldo → borrar volúmenes → restaurar → `verifyBookChain` OK en todos los libros de la semilla.
  2. Runbook con tiempos medidos (RTO) y frecuencia (RPO).
  3. Luis ejecuta el simulacro en el VPS y registra resultado (HUMANO).
- **DoD específica:** —
- **Verificación:** log del simulacro en el ODD

### E14-T05 — Observabilidad
- **Objetivo:** logs JSON con `requestId`, healthchecks de contenedores, métricas básicas (tiempo de maquetación, jobs fallidos), alerta por correo a Luis ante 5 errores 5xx en 5 min o job `render-pdf` fallido 3 veces.
- **Por qué:** NFR-REL-01.
- **Refs:** docs/13 R9
- **Depende de:** E08-T03
- **Skills:** psv-backend-nestjs
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Provocar errores en prueba dispara un único correo de alerta (con anti-spam de 30 min).
  2. `/api/v1/health` refleja caídas de db/redis/s3.
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- observability`

### E14-T06 — Imágenes de producción y despliegue
- **Objetivo:** Dockerfiles multi-etapa (api, worker, web estático), `infra/docker/compose.prod.yml`, `infra/caddy/Caddyfile.example` (TLS, CSP, cabeceras), runbook `docs/runbooks/despliegue.md` para el VPS Ubuntu 26 de Luis.
- **Por qué:** release.
- **Refs:** docs/04 §4
- **Depende de:** E14-T05
- **Skills:** psv-backend-nestjs, psv-security-privacy
- **Tamaño:** M · **HUMANO:** sí (despliegue real en el VPS)
- **Criterios de aceptación:**
  1. `docker compose -f infra/docker/compose.prod.yml up` levanta todo en local con TLS interno de Caddy.
  2. Imágenes sin dependencias de desarrollo; usuario no root.
  3. Migraciones corren como paso separado antes de iniciar la API.
- **DoD específica:** —
- **Verificación:** ejecución documentada

### E14-T07 — Runbook de incidentes y documentos legales base
- **Objetivo:** `docs/runbooks/incidentes.md`; borradores de política de privacidad, términos de uso y contrato de encargado de tratamiento en `docs/legal/` marcados "BORRADOR – requiere revisión de asesor".
- **Por qué:** NFR-LEGAL-02, LR-030, docs/11.
- **Refs:** docs/11, LR-030, LR-031
- **Depende de:** —
- **Skills:** psv-security-privacy
- **Tamaño:** M · **HUMANO:** sí (revisión por asesor legal)
- **Criterios de aceptación:**
  1. Los borradores cubren: responsable/encargado, finalidad, datos tratados, derechos ARCO-POL y cómo ejercerlos, conservación, ubicación de datos (pendiente OQ-016), seguridad, contacto.
  2. Revisión del asesor registrada (HUMANO) antes del piloto.
- **DoD específica:** —
- **Verificación:** revisión de documentos

### E14-T08 — Ejecución de la DoD de release
- **Objetivo:** recorrer docs/13 Nivel 3, generar `docs/release/MVP-checklist.md` con evidencia por punto y lista de pendientes HUMANO.
- **Por qué:** puerta G2.
- **Refs:** docs/13 Nivel 3, docs/14 G2
- **Depende de:** E14-T02, E14-T03, E14-T04, E14-T06, E14-T07, E09-T07, E11-T07, E12-T06, E13-T06
- **Skills:** psv-workflow
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Cada punto R1–R10 con estado y evidencia.
  2. `dod-verifier` APROBADO sobre el checklist.
- **DoD específica:** Engram `decision/gate-g2`.
- **Verificación:** documento de checklist
