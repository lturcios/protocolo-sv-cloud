/**
 * Documents digit by digit (DR-073, FR-LET-04) and folios in words (DR-074).
 *
 * A document number (DUI, NIT, passport) is personal data: errors never include it (docs/11).
 */
import { toWords } from './to-words.js';

export interface DigitsToWordsOptions {
  /** How the hyphen is read. Default 'guion' (current spelling); 'guión' is optional. */
  readonly hyphenWord?: 'guion' | 'guión';
  /** Default lower case; letters are always spelled in upper case. */
  readonly case?: 'upper' | 'lower';
}

const LOCALE = 'es-SV';
// Digits and Latin letters, in groups separated by single hyphens.
const DOCUMENT = /^[0-9A-Za-z]+(?:-[0-9A-Za-z]+)*$/;

/**
 * "01234567-8" → "cero uno dos tres cuatro cinco seis siete guion ocho"; passport letters stay
 * as upper-case letters ("A1234567" → "A uno dos tres cuatro cinco seis siete").
 */
export function digitsToWords(doc: string, options: DigitsToWordsOptions = {}): string {
  if (!DOCUMENT.test(doc)) {
    throw new RangeError('Document must contain digits, letters A–Z and single hyphens only');
  }
  const hyphen = options.hyphenWord ?? 'guion';
  const words = [...doc].map((char) => {
    if (char === '-') return hyphen;
    if (char >= '0' && char <= '9') return toWords(Number(char));
    return char.toUpperCase();
  });
  const text = words.join(' ');
  return options.case === 'upper' ? text.toLocaleUpperCase(LOCALE) : text;
}

/** Folio in upper-case words without apocope: 22 → "VEINTIDÓS", 21 → "VEINTIUNO" (DR-074). */
export function folioToWords(n: number): string {
  if (!Number.isInteger(n) || n < 1) throw new RangeError('Folio must be an integer ≥ 1');
  return toWords(n, { case: 'upper' });
}
