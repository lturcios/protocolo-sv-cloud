/**
 * Domain error catalog (docs/17): stable `PSV-<AREA>-<NNN>` codes, the i18n key of the
 * user-facing message and the suggested HTTP status. E01-T05 adds the remaining areas.
 */
export const DOMAIN_ERRORS = {
  // Unknown rule parameter key: a code bug, not a user error.
  'PSV-RULE-001': { httpStatus: 500, i18nKey: 'errors.rule.unknownParam' },
  // A system override (system_rule_params) is malformed or ambiguous.
  'PSV-RULE-002': { httpStatus: 500, i18nKey: 'errors.rule.invalidOverride' },
} as const satisfies Record<string, { httpStatus: number; i18nKey: string }>;

export type DomainErrorCode = keyof typeof DOMAIN_ERRORS;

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
