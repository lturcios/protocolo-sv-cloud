---
name: psv-security-privacy
description: Controles de seguridad y privacidad de Protocolo SV Cloud (auth con argon2id y MFA, sesiones, CSRF, redacción de logs, cifrado de archivos por inquilino, URLs firmadas, exportación, datos personales). Úsala en tareas de auth, archivos, logs, exportación, respaldo o datos de clientes.
---

# Seguridad y privacidad

Referencia: `docs/11-SECURITY-PRIVACY.md`.

## Recetas
- Contraseñas: `argon2.hash(pw, { type: argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 })`.
- MFA: `otplib` (TOTP, ventana ±1). Secreto cifrado con la KEK (`MFA_ENC_KEY`), nunca en claro.
- Tokens: access JWT 15 min (`jose`, HS256 con `JWT_SECRET` ≥ 32 bytes) en cookie `psv_at`; refresh opaco aleatorio (32 bytes) en cookie `psv_rt`, guardado como sha256 en `sessions`; rotación en cada uso; si se presenta un refresh ya rotado → revocar todas las sesiones del usuario.
- CSRF: cookie `psv_csrf` legible + encabezado `X-PSV-CSRF` igual en POST/PUT/PATCH/DELETE.
- Rate limit: `/auth/*` 10/min por IP y 5 intentos fallidos por correo en 15 min.
- Logs (pino `redact`): `req.headers.cookie`, `req.headers.authorization`, `*.password`, `*.token`, `*.docNumber`, `*.dui`, `*.nit`, `*.generales`, `*.snapshot`, `*.docJson`.
- Archivos: cifrar antes de subir con AES-256-GCM; DEK por inquilino (aleatoria, 32 bytes) guardada cifrada con la KEK (`FILE_KEK`) en `tenants.dek_enc` (agregar columna en E05). Formato del objeto: `iv(12) | tag(16) | ciphertext`. Descargas solo por la API (descifra y transmite) o URL firmada de un objeto temporal descifrado con expiración ≤ 10 min (preferir transmisión por API en MVP).
- Exportación: reautenticación reciente (< 5 min) obligatoria.

## Lista de revisión rápida (copiar al Log cuando aplique)
- [ ] Endpoint con guard y contexto de inquilino
- [ ] Entrada validada con zod
- [ ] Sin datos personales en logs ni mensajes de error
- [ ] Archivos cifrados y acceso controlado
- [ ] Bitácora registrada
- [ ] Prueba de otro inquilino
