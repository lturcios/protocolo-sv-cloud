/**
 * Amounts in US dollars in words (DR-071, FR-LET-02):
 * "{ENTERO} DÓLARES DE LOS ESTADOS UNIDOS DE AMÉRICA" plus cents as `FRACTION` ("CON 50/100",
 * default) or `WORDS` ("CON CINCUENTA CENTAVOS DE DÓLAR"); zero cents add nothing.
 *
 * The amount is a decimal string (strings at the boundary, psv-calculations). It is read
 * digit by digit, so there is no floating point: `0` or an integer without leading zeros,
 * optionally followed by 1–2 decimals. Anything else throws `RangeError`.
 */
import { toWords } from './to-words.js';

export interface MoneyToWordsOptions {
  /** Default lower case; upper keeps the accents ("DÓLARES", "AMÉRICA"). */
  readonly case?: 'upper' | 'lower';
  /** Default `FRACTION`. */
  readonly cents?: 'FRACTION' | 'WORDS';
  /** Only US dollars (El Salvador's currency). */
  readonly currency?: 'USD';
}

const AMOUNT = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/;
const MAX_DIGITS = 12; // toWords covers 0 ≤ n < 10^12
const LOCALE = 'es-SV';
// Spelled with the country's capitals; upper case turns it all into capitals.
const COUNTRY = 'de los Estados Unidos de América';

/** "un dólar" / "dos dólares"; "de dólares" after an exact "millón/millones". */
function dollars(units: number): string {
  const words = toWords(units, { apocope: true });
  if (units === 1) return `${words} dólar ${COUNTRY}`;
  const ofMillions = units >= 1_000_000 && units % 1_000_000 === 0;
  return `${words} ${ofMillions ? 'de ' : ''}dólares ${COUNTRY}`;
}

function cents(value: number, format: 'FRACTION' | 'WORDS'): string {
  if (format === 'FRACTION') return ` con ${String(value).padStart(2, '0')}/100`;
  const words = toWords(value, { apocope: true });
  return ` con ${words} ${value === 1 ? 'centavo' : 'centavos'} de dólar`;
}

export function moneyToWords(amount: string, options: MoneyToWordsOptions = {}): string {
  // Runtime guards for callers outside TypeScript (JSON from the API, templates).
  if (typeof amount !== 'string') throw new RangeError('Amount must be a decimal string');
  const format = options.cents ?? 'FRACTION';
  if (format !== 'FRACTION' && format !== 'WORDS') throw new RangeError('Unknown cents format');
  if (options.currency !== undefined && options.currency !== 'USD') {
    throw new RangeError('Only USD is supported');
  }
  const match = AMOUNT.exec(amount);
  if (match === null) {
    throw new RangeError('Amount must look like 1234 or 1234.5 or 1234.56 (max 2 decimals)');
  }
  const [, unitsText = '0', centsText] = match;
  if (unitsText.length > MAX_DIGITS) throw new RangeError('Amount must be below 10^12 dollars');

  const centsValue = centsText === undefined ? 0 : Number(centsText.padEnd(2, '0'));
  const words = dollars(Number(unitsText)) + (centsValue === 0 ? '' : cents(centsValue, format));
  return options.case === 'upper' ? words.toLocaleUpperCase(LOCALE) : words;
}
