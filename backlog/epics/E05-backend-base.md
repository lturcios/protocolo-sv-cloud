# E05 · Backend base: inquilinos, autenticación, RLS, bitácora, archivos

**Objetivo de la épica:** API segura y multiinquilino con autenticación completa, aislamiento RLS probado, bitácora inmutable, perfil del notario y almacenamiento cifrado de archivos.
**Rama:** `feat/E05-backend-base` · **Requisitos:** FR-AUTH-01..05, FR-NOT-01..02, FR-AUD-01, NFR-SEC-01..04, ADR-0003 · **Revisión:** `security-reviewer` + `dod-verifier`.

---

### E05-T01 — Infraestructura transversal de la API
- **Objetivo:** módulo de configuración, `nestjs-pino` con redacción, `ZodValidationPipe` global, filtro global de `DomainError`, `helmet`, `cookie-parser`, prefijo `/api/v1`, `requestId`, `Clock` inyectable.
- **Por qué:** base común para todos los módulos (skill psv-backend-nestjs).
- **Refs:** docs/17 NestJS, docs/11, skill psv-security-privacy §Logs
- **Depende de:** E00-T06, E01-T05, E01-T07
- **Skills:** psv-backend-nestjs, psv-security-privacy
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Un `DomainError('PSV-BOOK-001')` lanzado en un controlador de prueba responde con el HTTP del catálogo y `{error:{code,message}}` sin stack.
  2. Un log de una request con cuerpo `{dui:'01234567-8', password:'x'}` muestra ambos campos como `[Redacted]`.
  3. Cada respuesta incluye encabezado `x-request-id`.
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test`

### E05-T02 — Prisma, migración inicial y RLS
- **Objetivo:** mover `prisma/schema.draft.prisma` a `apps/api/prisma/schema.prisma` (solo modelos de esta épica: Tenant, User, Session, NotaryProfile, AuditLog, SystemRuleParam, SystemTariff), migración inicial con SQL de RLS y triggers de auditoría, `PrismaService.withTenant`.
- **Por qué:** ADR-0003; las épicas siguientes agregan sus modelos.
- **Refs:** docs/05, skill psv-prisma-rls, ADR-0003
- **Depende de:** E05-T01, E00-T04
- **Skills:** psv-prisma-rls
- **Tamaño:** L · **HUMANO:** no
- **Pasos sugeridos:**
  1. `apps/api/prisma/sql/rls/_template.sql`.
  2. `users`, `sessions`, `notary_profiles`, `audit_logs` con RLS forzado; `tenants` accesible por `id = app.tenant_id`.
  3. Agregar columna `dek_enc` a `tenants` (cifrado de archivos).
  4. Seeds de desarrollo vacíos por ahora.
  5. Infraestructura de pruebas con testcontainers (`test/setup-db.ts`).
- **Criterios de aceptación:**
  1. `prisma migrate dev` desde cero aplica sin errores con `app_owner`.
  2. `rls-coverage.spec.ts` pasa (todas las tablas con `tenant_id` tienen RLS + FORCE).
  3. `rls.spec.ts`: con contexto del inquilino B no se ven ni modifican filas del A en `users`, `sessions`, `notary_profiles`, `audit_logs`.
  4. UPDATE/DELETE en `audit_logs` falla con `PSV-AUD-001`.
- **DoD específica:** schema draft en raíz se marca como movido (README en `prisma/`).
- **Verificación:** `pnpm --filter api test -- rls`

### E05-T03 — Registro y verificación de correo
- **Objetivo:** `POST /auth/register`, correo de verificación (Mailpit en dev), `POST /auth/verify-email`.
- **Por qué:** FR-AUTH-01.
- **Refs:** FR-AUTH-01, skill psv-security-privacy
- **Depende de:** E05-T02
- **Skills:** psv-backend-nestjs, psv-security-privacy
- **Tamaño:** M · **HUMANO:** no
- **Pasos sugeridos:** lista de 10k contraseñas comunes en `apps/api/assets/common-passwords.txt` (fuente pública con licencia permisiva; si no hay red, Luis la provee — documentar); token de verificación aleatorio con hash en BD y expiración 24 h.
- **Criterios de aceptación:**
  1. Contraseña de 11 caracteres o incluida en la lista → 422 con mensaje en español.
  2. El registro crea Tenant + User OWNER + NotaryProfile vacío en una transacción.
  3. El correo llega a Mailpit con enlace válido; usar el enlace marca `emailVerifiedAt`.
  4. Un usuario sin verificar recibe 403 `PSV-AUTH-004` al crear libros (probar con endpoint protegido de ejemplo).
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- auth`

### E05-T04 — Inicio de sesión, tokens y sesiones
- **Objetivo:** login, refresh rotativo con detección de reutilización, logout, logout de todas las sesiones, bloqueo progresivo, rate limit, CSRF doble envío.
- **Por qué:** FR-AUTH-02, FR-AUTH-05.
- **Refs:** FR-AUTH-02, FR-AUTH-05, skill psv-security-privacy §Recetas
- **Depende de:** E05-T03
- **Skills:** psv-backend-nestjs, psv-security-privacy
- **Tamaño:** L · **HUMANO:** no
- **Criterios de aceptación:**
  1. Login correcto establece cookies `psv_at`, `psv_rt`, `psv_csrf` con atributos de FR-AUTH-02 CA2.
  2. Seis intentos fallidos en 15 min → 429 con mensaje neutro; el correo inexistente produce la misma respuesta que la contraseña incorrecta.
  3. Reusar un refresh ya rotado revoca todas las sesiones del usuario.
  4. POST sin `X-PSV-CSRF` válido → 403.
  5. `POST /auth/logout-all` revoca todas las sesiones.
- **DoD específica:** `security-reviewer` sobre esta tarea.
- **Verificación:** `pnpm --filter api test -- auth`

### E05-T05 — MFA TOTP y códigos de recuperación
- **Objetivo:** activar/desactivar MFA, desafío en login, 10 códigos de un solo uso.
- **Por qué:** FR-AUTH-03.
- **Refs:** FR-AUTH-03
- **Depende de:** E05-T04
- **Skills:** psv-security-privacy
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. Activar requiere un código válido; el secreto se guarda cifrado.
  2. Con MFA, login responde `mfa_required` y solo emite tokens tras código válido.
  3. Un código de recuperación usado no vuelve a funcionar.
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- mfa`

### E05-T06 — Recuperación de contraseña
- **Objetivo:** solicitar y restablecer con enlace de un solo uso (30 min); revoca sesiones.
- **Por qué:** FR-AUTH-04.
- **Refs:** FR-AUTH-04
- **Depende de:** E05-T04
- **Skills:** psv-security-privacy
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. La solicitud responde igual exista o no el correo.
  2. Enlace usado o vencido → 410.
  3. Restablecer revoca todas las sesiones previas.
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- password`

### E05-T07 — Servicio de bitácora
- **Objetivo:** `AuditService.log(tx, …)` + interceptor para acciones de auth + endpoint `GET /audit` (solo OWNER, paginado).
- **Por qué:** FR-AUD-01.
- **Refs:** FR-AUD-01, docs/05 reglas
- **Depende de:** E05-T02
- **Skills:** psv-backend-nestjs
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Login, logout, cambio de contraseña y activación de MFA generan entradas.
  2. `summary` nunca contiene correo completo ni datos personales (prueba con regex).
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- audit`

### E05-T08 — Perfil del notario
- **Objetivo:** `GET/PUT /notary-profile` con campos de FR-NOT-01 y tipografía por defecto (FR-NOT-02).
- **Por qué:** variables `{{notario.*}}` y preferencias.
- **Refs:** FR-NOT-01, FR-NOT-02
- **Depende de:** E05-T02
- **Skills:** psv-backend-nestjs
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Validación con esquema de `@psv/api-contract` (Typography incluida).
  2. Cambios registrados en bitácora.
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- notary`

### E05-T09 — Almacenamiento cifrado de archivos
- **Objetivo:** `FileStorageService` (S3/MinIO) con cifrado AES-256-GCM por inquilino (DEK envuelta con `FILE_KEK`), `put`, `getStream`, `delete`, claves `tenants/<tenantId>/<tipo>/<id>`.
- **Por qué:** NFR-SEC-02; PDF e imágenes contienen datos sensibles.
- **Refs:** docs/11, skill psv-security-privacy §Archivos
- **Depende de:** E05-T02
- **Skills:** psv-security-privacy, psv-backend-nestjs
- **Tamaño:** M · **HUMANO:** no
- **Criterios de aceptación:**
  1. El objeto guardado en MinIO no contiene el texto plano (prueba buscando una cadena conocida en los bytes).
  2. Descifrar con la DEK de otro inquilino falla.
  3. Rotar la KEK reenvuelve las DEK sin recifrar objetos (función + prueba).
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- storage`

### E05-T10 — Parámetros de reglas desde la base de datos
- **Objetivo:** cargar `system_rule_params` como overrides de `getRuleParam` (E01-T02) con caché de 5 min; seed con los valores por defecto.
- **Por qué:** ADR-0008; cambiar un plazo sin desplegar.
- **Refs:** ADR-0008
- **Depende de:** E05-T02, E01-T02
- **Skills:** psv-backend-nestjs, psv-notarial-domain
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Insertar un override con `effectiveFrom` hoy cambia el valor devuelto tras invalidar caché.
  2. `app_user` no puede escribir en `system_rule_params`.
- **DoD específica:** —
- **Verificación:** `pnpm --filter api test -- rules`

### E05-T11 — Cierre de épica con revisión de seguridad
- **Objetivo:** `security-reviewer` + `dod-verifier`; corregir hallazgos.
- **Por qué:** DoD de épica.
- **Refs:** docs/13 Nivel 2
- **Depende de:** E05-T03, E05-T04, E05-T05, E05-T06, E05-T07, E05-T08, E05-T09, E05-T10
- **Skills:** psv-workflow
- **Tamaño:** S · **HUMANO:** no
- **Criterios de aceptación:**
  1. Ambos subagentes APROBADO.
  2. `pnpm audit --prod` sin vulnerabilidades altas.
- **DoD específica:** Engram `status/epics/E05`.
- **Verificación:** informes en el Log
