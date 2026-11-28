/**
 * DUI (Documento Único de Identidad) per DR-060: 8 digits, hyphen, 1 check digit.
 * Check digit: sum of the 8 digits times weights 9..2; `v = (10 - (sum mod 10)) mod 10`.
 * Public algorithm, checked against 7 real DUIs on 2026-11-28 (docs/07). An invalid DUI is a
 * warning, not a block (DR-060).
 * Note: with these weights some single-digit changes keep the same check digit (an even
 * weight with a difference of 5, or weight 5 with an even difference).
 * Never log DUI values (docs/11).
 */

export const DUI_WEIGHTS: readonly number[] = Object.freeze([9, 8, 7, 6, 5, 4, 3, 2]);

const FIRST_EIGHT = /^\d{8}$/;
const NINE_DIGITS = /^\d{9}$/;
const CANONICAL = /^(\d{8})-(\d)$/;

/** Check digit for the first 8 digits of a DUI. */
export function duiCheckDigit(first8: string): number {
  if (!FIRST_EIGHT.test(first8)) throw new RangeError('DUI base must be exactly 8 digits');
  let sum = 0;
  for (let i = 0; i < 8; i++) sum += Number(first8[i]) * (DUI_WEIGHTS[i] ?? 0);
  return (10 - (sum % 10)) % 10;
}

/**
 * Why a DUI is invalid, or `null` when it is valid:
 * - `FORMAT`: not exactly `########-#` (normalize user input first);
 * - `ZERO_NUMBER`: number 00000000 was never issued; the first DUI was 00000001-8 (Luis,
 *   product owner, 2026-11-28), even though 00000000-0 passes the check digit;
 * - `CHECK_DIGIT`: the check digit does not match DR-060.
 */
export type DuiIssue = 'FORMAT' | 'ZERO_NUMBER' | 'CHECK_DIGIT';

export function duiIssue(value: string): DuiIssue | null {
  const match = CANONICAL.exec(value);
  if (match === null) return 'FORMAT';
  const [, first8 = '', check = ''] = match;
  if (first8 === '00000000') return 'ZERO_NUMBER';
  return duiCheckDigit(first8) === Number(check) ? null : 'CHECK_DIGIT';
}

/** True for `########-#` with a non-zero number and a matching check digit. */
export function isValidDui(value: string): boolean {
  return duiIssue(value) === null;
}

/** `012345678` → `01234567-8`. Exactly 9 digits, no separators. */
export function formatDui(digits: string): string {
  if (!NINE_DIGITS.test(digits)) throw new RangeError('DUI must be exactly 9 digits');
  return `${digits.slice(0, 8)}-${digits.slice(8)}`;
}

/**
 * Canonical `########-#` from user input: removes spaces and hyphens. Returns `null` when
 * 9 digits do not remain. Does not check the verifier digit (see `isValidDui`).
 */
export function normalizeDui(value: string): string | null {
  const digits = value.replace(/[\s-]/g, '');
  return NINE_DIGITS.test(digits) ? formatDui(digits) : null;
}
