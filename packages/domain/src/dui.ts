/**
 * DUI (Documento Único de Identidad) per DR-060: 8 digits, hyphen, 1 check digit.
 * Check digit: sum of the 8 digits times weights 9..2; `v = (10 - (sum mod 10)) mod 10`.
 * Public algorithm, certainty "Media": an invalid DUI is a warning, not a block (DR-060).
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

/** True for `########-#` with a matching check digit. Normalize user input first. */
export function isValidDui(value: string): boolean {
  const match = CANONICAL.exec(value);
  if (match === null) return false;
  const [, first8 = '', check = ''] = match;
  return duiCheckDigit(first8) === Number(check);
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
