# 05 — Modelo de datos

Borrador ejecutable: `prisma/schema.draft.prisma` (se mueve a `apps/api/prisma/schema.prisma` en E05-T02). Este documento explica el porqué de cada entidad.

## Convenciones

- PK `id uuid` (generado en la app con `crypto.randomUUID()`), `created_at`, `updated_at` (timestamptz, UTC).
- Toda entidad de negocio: `tenant_id uuid not null` + RLS (ADR-0003). Índices compuestos empiezan por `tenant_id`.
- Borrado lógico solo donde se indica (`deleted_at`); renglones congelados y bitácora nunca se borran.
- Montos: `numeric(14,2)`; en código `decimal.js`. Medidas: `numeric(8,3)` en mm.
- Tablas en `snake_case` plural (`@@map`), modelos Prisma en `PascalCase` singular.

## Entidades

| Entidad (modelo) | Tabla | Propósito | Campos clave | Notas |
| --- | --- | --- | --- | --- |
| Tenant | tenants | Despacho/notario cliente del SaaS | name, plan, status | Sin RLS (lo filtra el usuario); acceso solo vía su id |
| User | users | Persona que inicia sesión | tenantId, email (único global), passwordHash, role (OWNER en MVP), mfaSecretEnc, emailVerifiedAt | RLS |
| Session | sessions | Tokens de refresco | userId, tokenHash, expiresAt, revokedAt, userAgent, ip | RLS |
| NotaryProfile | notary_profiles | Datos del notario para razones/plantillas | fullName, shortName, address, phone, lawyerCardNo, sealText, defaultTypography (json) | 1:1 con Tenant en MVP |
| SheetProfile | sheet_profiles | Medidas físicas del papel protocolo | name, version, isSystem, widthMm, heightMm, sides (json: FRENTE/VUELTO → lineCount, firstBaselineMm, linePitchMm, marginLeftMm, marginRightMm), backgroundImageKey, verified | Sistema: tenant_id NULL + política de lectura pública |
| PrinterProfile | printer_profiles | Calibración por impresora | name, offsets (json por cara: dxMm, dyMm, scaleX, scaleY), feed | RLS |
| ProtocolBook | protocol_books | Libro de protocolo | number, authorizedAt, authority, sheetCount, paperSerialFrom/To, sheetProfileId, sheetProfileVersion, status, expiresAt, reservedSignatureLines, closedAt, deliveredAt | Único (tenantId, number) |
| Sheet | sheets | Hoja física del libro | bookId, folio (int), folioWords, paperSerial, status (LIBRE/EN_USO/USADA/INUTILIZADA), voidReason | Único (bookId, folio) |
| Instrument | instruments | Escritura/instrumento | bookId, number, type, title, grantedAt, status (BORRADOR/EN_IMPRESION/IMPRESO/FIRMADO/SUSPENDIDO), startFolio, startSide, startLine, endFolio, endSide, endLine, docJson, docVersion, templateId, templateVersion, typography (json), layoutHash | Único (bookId, number) |
| InstrumentVersion | instrument_versions | Historial del borrador | instrumentId, docJson, createdBy | Retener 50 últimas |
| InstrumentLine | instrument_lines | **Registro por renglón** | instrumentId, bookId, sheetId, folio, side, lineNo, text, styleRuns (json), xMm, yMm, engineVersion, srcFrom, srcTo, status (DRAFT/FROZEN), hash, prevHash, frozenAt, printJobId | Único (bookId, folio, side, lineNo, status='FROZEN') parcial; trigger anti-modificación |
| PrintJob | print_jobs | Trabajo de impresión | instrumentId, kind (PROTOCOL/TEST/PATCH/CALIBRATION), sides (json), printerProfileId, status (QUEUED/READY/FAILED), pdfKey, pdfSha256, requestedBy | RLS |
| SideConfirmation | side_confirmations | Resultado por cara | printJobId, folio, side, result (OK/FAILED), reason, sideHash, confirmedBy | RLS |
| Amendment | amendments | Enmiendas/entrelíneas/testados | instrumentId, type, folio, side, lineNo, charFrom, charTo, originalText, newText, patchPrintJobId, reasonText | RLS |
| Client | clients | Persona natural o jurídica | kind (NATURAL/JURIDICA), datos (columnas explícitas, ver schema), docType, docNumber, nit, searchText | Índice trigram en searchText |
| Representation | representations | Personería reutilizable | representativeClientId, representedClientId, capacity, personeriaText | RLS |
| Party | instrument_parties | Compareciente en instrumento | instrumentId, clientId, role, capacity, representationId, order, snapshot (json: generales a la fecha) | Snapshot para que cambios posteriores del cliente no alteren el instrumento |
| Template | templates | Plantilla | name, category, docJson, variablesSchema (json), version, isSeed, isDraftTechnical | Seed: tenant_id NULL lectura pública |
| CalcQuote | calc_quotes | Presupuesto | inputs (json), result (json), tariffVersions (json), validUntil, pdfKey | RLS |
| DeadlineAlert | deadline_alerts | Alertas programadas/enviadas | bookId, kind, dueAt, offsetDays, sentAt, channel | RLS |
| AuditLog | audit_logs | Bitácora inmutable | actorUserId, action, entity, entityId, summary, ip, userAgent | Solo INSERT (trigger) |
| SystemRuleParam | system_rule_params | Parámetros legales | key, value (json), effectiveFrom, effectiveTo, sourceRef, verified, notes | Sin tenant; solo lectura para app_user |
| SystemTariff | system_tariffs | Tarifas versionadas | code, table (json), effectiveFrom, effectiveTo, sourceRef, verified | Igual |
| ExportJob | export_jobs | Exportación total | status, fileKey, expiresAt | RLS |

## Reglas de integridad críticas

1. `instrument_lines` con `status='FROZEN'`: sin UPDATE ni DELETE (trigger `prevent_frozen_line_mutation`).
2. No pueden existir dos renglones FROZEN en la misma posición (índice único parcial).
3. Confirmación de cara (OK) = una transacción: insertar `side_confirmations`, congelar renglones con hash, actualizar `sheets.status`, actualizar `instruments.end*` y `status`, insertar `audit_logs`.
4. `audit_logs`: trigger que impide UPDATE/DELETE.
5. Una hoja `INUTILIZADA` no puede volver a `LIBRE`.

## SQL de RLS (patrón, en `apps/api/prisma/sql/rls/`)

```sql
ALTER TABLE protocol_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE protocol_books FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON protocol_books
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);
```

Tablas con filas del sistema (`sheet_profiles`, `templates`):

```sql
CREATE POLICY read_system_or_own ON templates FOR SELECT
  USING (tenant_id IS NULL OR tenant_id = current_setting('app.tenant_id', true)::uuid);
CREATE POLICY write_own ON templates FOR ALL
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);
```

Las migraciones de Prisma no generan RLS: cada migración que crea una tabla de negocio debe incluir su archivo SQL de RLS (`prisma migrate dev --create-only` y editar). La prueba `rls-coverage.spec.ts` falla si alguna tabla con columna `tenant_id` no tiene RLS forzado.
