# 11 — Seguridad y privacidad

## Activos
Generales de clientes (DUI, NIT, domicilio, estado familiar), contenido de instrumentos (patrimonio, deudas, testamentos), libro de protocolo, credenciales, claves de cifrado.

## Amenazas principales y controles

| Amenaza | Control | Verificación |
| --- | --- | --- |
| Acceso cruzado entre notarios | RLS forzado (ADR-0003), rol `app_user` sin BYPASSRLS | `rls.spec.ts`, `rls-coverage.spec.ts` |
| Robo de credenciales | argon2id (m=64MB, t=3, p=1), MFA TOTP, bloqueo progresivo, rate limit (`@nestjs/throttler`) | Pruebas de auth |
| Robo de sesión | Cookies HttpOnly/Secure/SameSite=Lax, refresh rotativo con detección de reutilización (revoca la familia) | Prueba de reutilización |
| CSRF | SameSite=Lax + encabezado `X-PSV-CSRF` (doble envío) en métodos no GET | e2e |
| XSS | React escapa por defecto; TipTap con esquema cerrado; CSP estricta (`default-src 'self'`) vía Caddy/helmet | Revisión + prueba de pegado de HTML malicioso |
| Fuga en logs | Redacción en pino (`redact`: password, token, dui, nit, docNumber, *.generales); prueba que busca patrones DUI en logs de e2e | NFR-SEC-03 |
| Exposición de archivos | Bucket privado; URLs firmadas ≤ 10 min; cifrado AES-256-GCM con DEK por inquilino envuelta con KEK del entorno | Prueba de descarga sin firma |
| Pérdida de datos | Respaldo diario cifrado (restic) fuera del VPS; simulacro de restauración | DoD release |
| Alteración del protocolo | Renglones FROZEN inmutables + cadena de hashes (ADR-0006) | `verifyBookChain` |
| Dependencias vulnerables | `pnpm audit --prod` en CI; Renovate (opcional) | CI |
| Abuso de exportación | Exportación solo por OWNER con reautenticación (contraseña + MFA si activo) y bitácora | e2e |

## Privacidad (LR-030)
- Minimización: solo los campos necesarios para los instrumentos; NIT y teléfono opcionales.
- Finalidad: redacción de instrumentos del notario; el notario es responsable del tratamiento y LTSOFT es encargado (contrato de encargo a redactar con asesor — HUMANO).
- Derechos ARCO-POL: el notario puede exportar y eliminar datos de un cliente (si no está vinculado a instrumentos congelados: en ese caso se anonimiza la ficha y se conserva el snapshot del instrumento por obligación legal del protocolo — OQ-015).
- Ubicación de datos: confirmar país de los VPS y evaluar si aplica régimen de transferencia internacional (OQ-016).
- Sin uso de datos de clientes para análisis o IA.
- Analítica de producto solo con eventos sin contenido (PRD §8).

## Gestión de secretos
`.env` fuera del repo; `.env.example` sin valores; en producción variables del contenedor o archivo con permisos 600. Rotación de KEK documentada.

## Incidentes
Procedimiento breve en `docs/runbooks/incidentes.md` (se crea en E14): detección, contención, notificación al notario y, si aplica, a la autoridad conforme a LR-030/LR-031.
