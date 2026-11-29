/**
 * Integers 0 ≤ n < 10^12 in Spanish words, es-SV (DR-070, FR-LET-01).
 *
 * "uno" shortens to "un" (and "veintiuno" to "veintiún") before "mil" and "millón/millones",
 * which Spanish always requires: 21 000 → "veintiún mil", 101 000 → "ciento un mil",
 * 1 000 000 → "un millón". 1 000 is "mil", never "un mil".
 *
 * Options (E02-T02): `apocope` shortens the final unit before a masculine noun ("un dólar",
 * "veintiún años"); `gender: 'f'` makes the final unit and the hundreds of the last two groups
 * feminine ("una hora", "doscientas mil hojas"). "mil" keeps "veintiún" and the millions group
 * stays masculine ("doscientos millones"), because "mil" and "millón" are masculine.
 * `gender: 'f'` wins over `apocope`.
 */

export interface ToWordsOptions {
  /** Default lower case; upper keeps the accents ("VEINTIDÓS"). */
  readonly case?: 'upper' | 'lower';
  /** Default 'm'. */
  readonly gender?: 'm' | 'f';
  /** Final "uno" → "un" before a masculine noun. Default false. */
  readonly apocope?: boolean;
}

/** How a final unit 1 is written: "uno", "un" (apocope) or "una" (feminine). */
type UnitForm = 'uno' | 'un' | 'una';

const LIMIT = 1_000_000_000_000;
const LOCALE = 'es-SV';

// 0–29 have their own words (16–29 are single words, some with an accent).
const UNDER_30 = [
  'cero',
  'uno',
  'dos',
  'tres',
  'cuatro',
  'cinco',
  'seis',
  'siete',
  'ocho',
  'nueve',
  'diez',
  'once',
  'doce',
  'trece',
  'catorce',
  'quince',
  'dieciséis',
  'diecisiete',
  'dieciocho',
  'diecinueve',
  'veinte',
  'veintiuno',
  'veintidós',
  'veintitrés',
  'veinticuatro',
  'veinticinco',
  'veintiséis',
  'veintisiete',
  'veintiocho',
  'veintinueve',
] as const;
const TENS = [
  '',
  '',
  '',
  'treinta',
  'cuarenta',
  'cincuenta',
  'sesenta',
  'setenta',
  'ochenta',
  'noventa',
] as const;
const HUNDREDS = [
  '',
  'ciento',
  'doscientos',
  'trescientos',
  'cuatrocientos',
  'quinientos',
  'seiscientos',
  'setecientos',
  'ochocientos',
  'novecientos',
] as const;

const ONE: Readonly<Record<UnitForm, string>> = { uno: 'uno', un: 'un', una: 'una' };
const TWENTY_ONE: Readonly<Record<UnitForm, string>> = {
  uno: 'veintiuno',
  un: 'veintiún',
  una: 'veintiuna',
};

/** 1–99, writing a final unit 1 in the given form. */
function under100(n: number, one: UnitForm): string {
  if (n === 1) return ONE[one];
  if (n === 21) return TWENTY_ONE[one];
  if (n < 30) return UNDER_30[n] ?? '';
  const tens = TENS[Math.floor(n / 10)] ?? '';
  const unit = n % 10;
  if (unit === 0) return tens;
  return `${tens} y ${unit === 1 ? ONE[one] : (UNDER_30[unit] ?? '')}`;
}

/** 1–999. Exactly 100 is "cien"; 101–199 start with "ciento"; feminine 200–900 end in "-as". */
function under1000(n: number, one: UnitForm, feminine: boolean): string {
  if (n === 100) return 'cien';
  const base = HUNDREDS[Math.floor(n / 100)] ?? '';
  const hundreds = feminine && base.endsWith('ientos') ? `${base.slice(0, -2)}as` : base;
  const rest = n % 100;
  if (rest === 0) return hundreds;
  const tail = under100(rest, one);
  return hundreds === '' ? tail : `${hundreds} ${tail}`;
}

/** 1–999 999: "{x} mil {y}", with "mil" alone for 1 000 and "un" always before "mil". */
function under1e6(n: number, one: UnitForm, feminine: boolean): string {
  const thousands = Math.floor(n / 1000);
  const rest = n % 1000;
  const parts: string[] = [];
  if (thousands === 1) parts.push('mil');
  else if (thousands > 1) parts.push(`${under1000(thousands, 'un', feminine)} mil`);
  if (rest > 0) parts.push(under1000(rest, one, feminine));
  return parts.join(' ');
}

function toCount(n: number | bigint): number {
  if (typeof n === 'bigint') {
    if (n < 0n || n >= BigInt(LIMIT)) throw new RangeError('toWords expects 0 ≤ n < 10^12');
    return Number(n);
  }
  if (!Number.isInteger(n) || n < 0 || n >= LIMIT) {
    throw new RangeError('toWords expects an integer 0 ≤ n < 10^12');
  }
  return n;
}

export function toWords(n: number | bigint, options: ToWordsOptions = {}): string {
  const value = toCount(n);
  let words: string;
  if (value === 0) {
    words = 'cero';
  } else {
    const millions = Math.floor(value / 1_000_000);
    const rest = value % 1_000_000;
    const parts: string[] = [];
    const feminine = options.gender === 'f';
    const one: UnitForm = feminine ? 'una' : options.apocope === true ? 'un' : 'uno';
    // The millions group is always masculine ("millón" is masculine).
    if (millions === 1) parts.push('un millón');
    else if (millions > 1) parts.push(`${under1e6(millions, 'un', false)} millones`);
    if (rest > 0) parts.push(under1e6(rest, one, feminine));
    words = parts.join(' ');
  }
  return options.case === 'upper' ? words.toLocaleUpperCase(LOCALE) : words;
}
