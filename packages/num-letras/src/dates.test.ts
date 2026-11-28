import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ageAt, ageToWords, dateToWords, timeToWords, toWords } from './index.js';
import { readCases } from './test/casos.js';

const params = { numRuns: 500, seed: Number(process.env.FC_SEED ?? 42) };

describe('dateToWords (DR-072, FR-LET-03)', () => {
  it('S13: day, month and year in words; day 1 is "uno" by default', () => {
    expect(dateToWords('2026-03-15')).toBe('quince de marzo de dos mil veintiséis');
    expect(dateToWords('2026-03-01')).toBe('uno de marzo de dos mil veintiséis');
  });

  it('S13: firstDay "primero"', () => {
    expect(dateToWords('2026-03-01', { firstDay: 'primero' })).toBe(
      'primero de marzo de dos mil veintiséis',
    );
    expect(dateToWords('2026-03-02', { firstDay: 'primero' })).toBe(
      'dos de marzo de dos mil veintiséis',
    );
  });

  it('runs every date row of casos.csv', () => {
    const cases = readCases('date');
    expect(cases).toHaveLength(5);
    for (const { input, options, rawOptions, expected } of cases) {
      const firstDay = options.firstDay === 'primero' ? ('primero' as const) : ('uno' as const);
      expect(dateToWords(input, { firstDay }), `${input} ${rawOptions}`).toBe(expected);
    }
  });

  it.each([
    ['2026-01-31', 'treinta y uno de enero de dos mil veintiséis'],
    ['2028-02-29', 'veintinueve de febrero de dos mil veintiocho'],
    ['1999-04-10', 'diez de abril de mil novecientos noventa y nueve'],
    ['2026-05-22', 'veintidós de mayo de dos mil veintiséis'],
    ['2026-06-16', 'dieciséis de junio de dos mil veintiséis'],
    ['2026-07-04', 'cuatro de julio de dos mil veintiséis'],
    ['2026-08-30', 'treinta de agosto de dos mil veintiséis'],
    ['2026-09-21', 'veintiuno de septiembre de dos mil veintiséis'],
    ['2026-10-12', 'doce de octubre de dos mil veintiséis'],
    ['2026-11-28', 'veintiocho de noviembre de dos mil veintiséis'],
  ])('%s → %s', (iso, expected) => {
    expect(dateToWords(iso)).toBe(expected);
  });

  it('upper case keeps the accents', () => {
    expect(dateToWords('2026-03-15', { case: 'upper' })).toBe(
      'QUINCE DE MARZO DE DOS MIL VEINTISÉIS',
    );
  });

  it.each(['2026-02-29', '2026-13-01', '2026-04-31', '2026-3-15', '15/03/2026', '0000-01-01', ''])(
    'rejects %j with RangeError',
    (iso) => {
      expect(() => dateToWords(iso)).toThrow(RangeError);
    },
  );
});

describe('timeToWords (DR-072)', () => {
  it('S14: 10:30, 13:00 and 1:00', () => {
    expect(timeToWords(10, 30)).toBe('las diez horas y treinta minutos');
    expect(timeToWords(13, 0)).toBe('las trece horas');
    expect(timeToWords(1, 0)).toBe('la una hora');
  });

  it('runs every time row of casos.csv', () => {
    const cases = readCases('time');
    expect(cases).toHaveLength(6);
    for (const { input, expected } of cases) {
      const [hh = '', mm = ''] = input.split(':');
      expect(timeToWords(Number(hh), Number(mm)), input).toBe(expected);
    }
  });

  it.each([
    [21, 21, 'las veintiuna horas y veintiún minutos'],
    [23, 59, 'las veintitrés horas y cincuenta y nueve minutos'],
    [0, 0, 'las cero horas'],
    [1, 1, 'la una hora y un minuto'],
    [12, 31, 'las doce horas y treinta y un minutos'],
  ])('%i:%i → %s', (hh, mm, expected) => {
    expect(timeToWords(hh, mm)).toBe(expected);
  });

  it('upper case', () => {
    expect(timeToWords(10, 30, { case: 'upper' })).toBe('LAS DIEZ HORAS Y TREINTA MINUTOS');
  });

  it.each([
    [24, 0],
    [-1, 0],
    [10, 60],
    [10, -1],
    [10.5, 0],
    [10, 1.5],
  ])('rejects %d:%d with RangeError', (hh, mm) => {
    expect(() => timeToWords(hh, mm)).toThrow(RangeError);
  });
});

describe('ageAt and ageToWords (DR-062)', () => {
  it('S15: completed years at the given date', () => {
    expect(ageToWords('1990-03-16', '2026-03-15')).toBe('treinta y cinco años');
    expect(ageToWords('1990-03-16', '2026-03-16')).toBe('treinta y seis años');
  });

  it('runs every age row of casos.csv', () => {
    const cases = readCases('age');
    expect(cases).toHaveLength(4);
    for (const { input, expected } of cases) {
      const [birth = '', at = ''] = input.split('@');
      expect(ageToWords(birth, at), input).toBe(expected);
    }
  });

  it('a 29 February birthday counts on 28 February in non-leap years', () => {
    expect(ageAt('2000-02-29', '2025-02-27')).toBe(24);
    expect(ageAt('2000-02-29', '2025-02-28')).toBe(25);
    expect(ageAt('2000-02-29', '2028-02-28')).toBe(27);
    expect(ageAt('2000-02-29', '2028-02-29')).toBe(28);
  });

  it.each([
    ['2025-03-15', '2026-03-15', 'un año'],
    ['2005-03-15', '2026-03-15', 'veintiún años'],
    ['2026-03-15', '2026-03-15', 'cero años'],
  ])('%s at %s → %s', (birth, at, expected) => {
    expect(ageToWords(birth, at)).toBe(expected);
  });

  it('upper case', () => {
    expect(ageToWords('1990-03-16', '2026-03-16', { case: 'upper' })).toBe('TREINTA Y SEIS AÑOS');
  });

  it('rejects a date before the birth date and malformed dates', () => {
    expect(() => ageAt('2026-03-16', '2026-03-15')).toThrow(RangeError);
    expect(() => ageAt('1990-02-30', '2026-03-15')).toThrow(RangeError);
    expect(() => ageToWords('1990-03-16', '2026/03/16')).toThrow(RangeError);
  });

  it('age properties: increases by one on each birthday (500 runs)', () => {
    const birth = fc
      .record({
        year: fc.integer({ min: 1900, max: 2010 }),
        month: fc.integer({ min: 1, max: 12 }),
        day: fc.integer({ min: 1, max: 28 }),
      })
      .map(({ year, month, day }) => ({
        year,
        iso: `${String(year)}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        mmdd: `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      }));
    fc.assert(
      fc.property(birth, fc.integer({ min: 0, max: 100 }), (b, years) => {
        const birthday = `${String(b.year + years)}-${b.mmdd}`;
        expect(ageAt(b.iso, birthday)).toBe(years);
        expect(ageToWords(b.iso, birthday)).toBe(
          `${toWords(years, { apocope: true })} ${years === 1 ? 'año' : 'años'}`,
        );
      }),
      params,
    );
  });
});

describe('29 February birthday rule is a parameter (OQ-026)', () => {
  it('FEB_28 is the default (casos.csv row 63)', () => {
    expect(ageAt('2000-02-29', '2025-02-28')).toBe(25);
    expect(ageAt('2000-02-29', '2025-02-28', { leapBirthday: 'FEB_28' })).toBe(25);
  });

  it('MAR_1 counts the birthday on 1 March in non-leap years', () => {
    expect(ageAt('2000-02-29', '2025-02-28', { leapBirthday: 'MAR_1' })).toBe(24);
    expect(ageAt('2000-02-29', '2025-03-01', { leapBirthday: 'MAR_1' })).toBe(25);
    expect(ageAt('2000-02-29', '2028-02-29', { leapBirthday: 'MAR_1' })).toBe(28);
    expect(ageToWords('2000-02-29', '2025-02-28', { leapBirthday: 'MAR_1' })).toBe(
      'veinticuatro años',
    );
  });

  it('does not change other birthdays', () => {
    expect(ageAt('1990-03-16', '2026-03-16', { leapBirthday: 'MAR_1' })).toBe(36);
    expect(ageAt('2000-02-28', '2025-02-28', { leapBirthday: 'MAR_1' })).toBe(25);
  });
});
