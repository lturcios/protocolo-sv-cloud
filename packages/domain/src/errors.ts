/**
 * Domain error catalog (docs/17): stable `PSV-<AREA>-<NNN>` codes, the i18n key of the
 * user-facing message and the suggested HTTP status (the API filter maps it, E05-T01).
 *
 * Rules: a code is never reused or renumbered; numbers may skip. Only cases already described
 * in the backlog or docs get a code (source in each comment). The catalog is a list so the
 * uniqueness test can catch a duplicated code (an object literal would silently keep the last).
 * Spanish texts for each i18nKey live with the consumers (API E05-T01, web E07).
 */

export const DOMAIN_ERROR_AREAS = [
  'AUTH',
  'BOOK',
  'SHEET',
  'INSTR',
  'LINE',
  'PRT',
  'AMD',
  'CLI',
  'TPL',
  'CALC',
  'RULE',
  'AUD',
] as const;

export type DomainErrorArea = (typeof DOMAIN_ERROR_AREAS)[number];

export interface DomainErrorEntry {
  readonly code: `PSV-${DomainErrorArea}-${string}`;
  readonly httpStatus: 400 | 401 | 403 | 404 | 409 | 422 | 429 | 500;
  readonly i18nKey: string;
}

export const DOMAIN_ERROR_LIST = [
  // AUTH — E05
  // Wrong email or password; same answer for an unknown email (E05-T04 CA2).
  { code: 'PSV-AUTH-001', httpStatus: 401, i18nKey: 'errors.auth.invalidCredentials' },
  // Too many failed attempts: 5 per email in 15 min (E05-T04 CA2, psv-security-privacy).
  { code: 'PSV-AUTH-002', httpStatus: 429, i18nKey: 'errors.auth.tooManyAttempts' },
  // Password too short or in the blocklist (E05-T03 CA1).
  { code: 'PSV-AUTH-003', httpStatus: 422, i18nKey: 'errors.auth.weakPassword' },
  // Email not verified yet (E05-T03 CA4).
  { code: 'PSV-AUTH-004', httpStatus: 403, i18nKey: 'errors.auth.emailNotVerified' },
  // Sensitive action without recent re-authentication, < 5 min (E14-T03 CA2, docs/11).
  { code: 'PSV-AUTH-005', httpStatus: 401, i18nKey: 'errors.auth.recentLoginRequired' },

  // BOOK — E06
  // Fewer sheets than book.minSheets (FR-BOOK-01 CA1, DR-001).
  { code: 'PSV-BOOK-001', httpStatus: 422, i18nKey: 'errors.book.tooFewSheets' },
  // Book number already used in the tenant (E06-T03 CA3).
  { code: 'PSV-BOOK-002', httpStatus: 409, i18nKey: 'errors.book.duplicateNumber' },
  // New instrument in an expired (VENCIDO) book (E06-T06 CA2).
  { code: 'PSV-BOOK-004', httpStatus: 409, i18nKey: 'errors.book.expired' },

  // SHEET — E06
  // System sheet profiles are read-only (E06-T02 CA1).
  { code: 'PSV-SHEET-001', httpStatus: 403, i18nKey: 'errors.sheet.systemProfileReadOnly' },
  // A used sheet or one with frozen lines cannot be voided (E06-T05 CA2, DR-006).
  { code: 'PSV-SHEET-002', httpStatus: 409, i18nKey: 'errors.sheet.cannotVoidUsedSheet' },

  // INSTR — E01/E06
  // Only the last draft can be deleted (E06-T07 CA2).
  { code: 'PSV-INSTR-001', httpStatus: 409, i18nKey: 'errors.instr.notLastDraft' },
  // Stale docVersion on save (E06-T08 CA1, optimistic control).
  { code: 'PSV-INSTR-002', httpStatus: 409, i18nKey: 'errors.instr.versionConflict' },
  // Suspending an instrument without printed sides (E06-T09 CA1).
  { code: 'PSV-INSTR-003', httpStatus: 409, i18nKey: 'errors.instr.suspendUnprinted' },
  // Unsupported ProseMirror node in the document (E01-T06 CA4).
  { code: 'PSV-INSTR-010', httpStatus: 422, i18nKey: 'errors.instr.unsupportedNode' },
  // The edit changes text that falls on frozen sides (E06-T08 CA3).
  { code: 'PSV-INSTR-020', httpStatus: 409, i18nKey: 'errors.instr.frozenTextChanged' },

  // LINE — E06 (database trigger, E06-T08 CA6, psv-prisma-rls)
  { code: 'PSV-LINE-001', httpStatus: 409, i18nKey: 'errors.line.frozen' },

  // PRT — E08
  // Requested sides are not the next unprinted ones (E08-T03 CA1).
  { code: 'PSV-PRT-001', httpStatus: 409, i18nKey: 'errors.prt.sideOutOfOrder' },
  // PDF generation failed; the user is told to retry and quote the code (docs/10).
  { code: 'PSV-PRT-002', httpStatus: 500, i18nKey: 'errors.prt.pdfFailed' },
  // The side was already confirmed (E08-T05 CA3).
  { code: 'PSV-PRT-003', httpStatus: 409, i18nKey: 'errors.prt.sideAlreadyConfirmed' },

  // CLI — E10
  // Deleting a client with active representations needs confirmation (E10-T03 CA2).
  { code: 'PSV-CLI-001', httpStatus: 409, i18nKey: 'errors.cli.hasActiveRepresentations' },

  // TPL — E11
  // Required template variable missing; details carry the variable name (E11-T01 CA1).
  { code: 'PSV-TPL-001', httpStatus: 422, i18nKey: 'errors.tpl.missingVariable' },

  // RULE — E01-T02
  // Unknown rule parameter key: a code bug, not a user error.
  { code: 'PSV-RULE-001', httpStatus: 500, i18nKey: 'errors.rule.unknownParam' },
  // A system override (system_rule_params) is malformed or ambiguous.
  { code: 'PSV-RULE-002', httpStatus: 500, i18nKey: 'errors.rule.invalidOverride' },

  // AUD — E05 (database trigger)
  // audit_logs is append-only (E05-T02 CA4).
  { code: 'PSV-AUD-001', httpStatus: 409, i18nKey: 'errors.aud.appendOnly' },
] as const satisfies readonly DomainErrorEntry[];

export type DomainErrorCode = (typeof DOMAIN_ERROR_LIST)[number]['code'];

export type DomainErrorInfo = Pick<DomainErrorEntry, 'httpStatus' | 'i18nKey'>;

export const DOMAIN_ERRORS: Readonly<Record<DomainErrorCode, DomainErrorInfo>> = Object.freeze(
  Object.fromEntries(
    DOMAIN_ERROR_LIST.map(({ code, httpStatus, i18nKey }) => [code, { httpStatus, i18nKey }]),
  ) as Record<DomainErrorCode, DomainErrorInfo>,
);

/** Error with a stable code. `details` must never contain personal data (docs/11). */
export class DomainError extends Error {
  override readonly name = 'DomainError';
  readonly code: DomainErrorCode;
  readonly i18nKey: string;
  readonly httpStatus: number;
  readonly details: Readonly<Record<string, unknown>> | undefined;

  constructor(code: DomainErrorCode, details?: Readonly<Record<string, unknown>>) {
    const entry = DOMAIN_ERRORS[code];
    super(`${code} (${entry.i18nKey})`);
    this.code = code;
    this.i18nKey = entry.i18nKey;
    this.httpStatus = entry.httpStatus;
    this.details = details;
  }
}
