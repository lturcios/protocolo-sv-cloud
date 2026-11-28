/**
 * Dates, times and ages in words (DR-062, DR-072, FR-LET-03).
 *
 * - Dates: "{día} de {mes} de {año}"; day 1 is "uno" or "primero" (`firstDay`), other days have
 *   no apocope ("veintiuno de marzo").
 * - Times: "hora" is feminine ("la una hora", "las veintiuna horas"); minutes are masculine with
 *   apocope ("y un minuto", "y veintiún minutos"); zero minutes are omitted.
 * - Ages: completed years at the given date; a 29 February birthday counts on 28 February in
 *   non-leap years.
 *
 * Dates are ISO `YYYY-MM-DD` strings checked against the real calendar; no `Date` object is
 * used, so the result never depends on the time zone.
 */
import { toWords } from './to-words.js';

export interface WordsCaseOption {
  /** Default lower case; upper keeps the accents. */
  readonly case?: 'upper' | 'lower';
}

export interface DateToWordsOptions extends WordsCaseOption {
  /** How day 1 is read. Default 'uno'. */
  readonly firstDay?: 'uno' | 'primero';
}

const LOCALE = 'es-SV';
const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

interface CalendarDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

const isLeapYear = (year: number): boolean =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function parseIsoDate(value: string, field: string): CalendarDate {
  const match = ISO_DATE.exec(value);
  const [, y = '', m = '', d = ''] = match ?? [];
  const date = { year: Number(y), month: Number(m), day: Number(d) };
  const valid =
    match !== null &&
    date.year >= 1 &&
    date.month >= 1 &&
    date.month <= 12 &&
    date.day >= 1 &&
    date.day <= daysInMonth(date.year, date.month);
  if (!valid) throw new RangeError(`${field} must be a real YYYY-MM-DD date`);
  return date;
}

const withCase = (words: string, options: WordsCaseOption): string =>
  options.case === 'upper' ? words.toLocaleUpperCase(LOCALE) : words;

/** "quince de marzo de dos mil veintiséis". */
export function dateToWords(iso: string, options: DateToWordsOptions = {}): string {
  const { year, month, day } = parseIsoDate(iso, 'Date');
  const dayWords = day === 1 && options.firstDay === 'primero' ? 'primero' : toWords(day);
  return withCase(`${dayWords} de ${MONTHS[month - 1] ?? ''} de ${toWords(year)}`, options);
}

/** "las diez horas y treinta minutos"; "la una hora"; "las trece horas". */
export function timeToWords(hh: number, mm: number, options: WordsCaseOption = {}): string {
  if (!Number.isInteger(hh) || hh < 0 || hh > 23 || !Number.isInteger(mm) || mm < 0 || mm > 59) {
    throw new RangeError('Time must be hh 0–23 and mm 0–59');
  }
  const hours = hh === 1 ? 'la una hora' : `las ${toWords(hh, { gender: 'f' })} horas`;
  const minutes =
    mm === 0 ? '' : ` y ${toWords(mm, { apocope: true })} ${mm === 1 ? 'minuto' : 'minutos'}`;
  return withCase(hours + minutes, options);
}

/** Completed years on `at` (DR-062); 29 February birthdays count on 28 February. */
export function ageAt(birthIso: string, atIso: string): number {
  const birth = parseIsoDate(birthIso, 'Birth date');
  const at = parseIsoDate(atIso, 'Date');
  // This year's birthday: 29 February becomes 28 February in non-leap years.
  const birthdayDay = Math.min(birth.day, daysInMonth(at.year, birth.month));
  const hadBirthday = at.month > birth.month || (at.month === birth.month && at.day >= birthdayDay);
  const age = at.year - birth.year - (hadBirthday ? 0 : 1);
  if (age < 0) throw new RangeError('Date must not be before the birth date');
  return age;
}

/** "treinta y cinco años"; "un año". */
export function ageToWords(birthIso: string, atIso: string, options: WordsCaseOption = {}): string {
  const age = ageAt(birthIso, atIso);
  return withCase(`${toWords(age, { apocope: true })} ${age === 1 ? 'año' : 'años'}`, options);
}
