import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { moneyToWords, toWords, type MoneyToWordsOptions } from './index.js';
import { readCases } from './test/casos.js';

const USD = 'DÓLARES DE LOS ESTADOS UNIDOS DE AMÉRICA';

const toOptions = (options: Readonly<Record<string, string>>): MoneyToWordsOptions => ({
  ...(options.case === 'upper' ? { case: 'upper' as const } : {}),
  ...(options.cents === 'WORDS' ? { cents: 'WORDS' as const } : {}),
  ...(options.cents === 'FRACTION' ? { cents: 'FRACTION' as const } : {}),
});

describe('moneyToWords (DR-071, FR-LET-02)', () => {
  it('S8: "25000.50" upper FRACTION', () => {
    expect(moneyToWords('25000.50', { case: 'upper', cents: 'FRACTION' })).toBe(
      `VEINTICINCO MIL ${USD} CON 50/100`,
    );
  });

  it('S9: "1.00" → "UN DÓLAR DE LOS ESTADOS UNIDOS DE AMÉRICA"', () => {
    expect(moneyToWords('1.00', { case: 'upper' })).toBe(
      'UN DÓLAR DE LOS ESTADOS UNIDOS DE AMÉRICA',
    );
  });

  it('S10: "1000000" → "UN MILLÓN DE DÓLARES DE LOS ESTADOS UNIDOS DE AMÉRICA"', () => {
    expect(moneyToWords('1000000', { case: 'upper' })).toBe(`UN MILLÓN DE ${USD}`);
  });

  it('S11: "0.05" WORDS', () => {
    expect(moneyToWords('0.05', { case: 'upper', cents: 'WORDS' })).toBe(
      `CERO ${USD} CON CINCO CENTAVOS DE DÓLAR`,
    );
  });

  it.each([
    '10.005',
    '-1.00',
    '1,000.00',
    '1.',
    '.50',
    ' 1.00',
    '1.00 ',
    '01.00',
    'abc',
    '',
    '1e3',
  ])('S12: rejects %j with a validation error', (amount) => {
    expect(() => moneyToWords(amount)).toThrow(RangeError);
  });

  it('rejects amounts of 10^12 dollars or more (toWords range)', () => {
    expect(() => moneyToWords('1000000000000.00')).toThrow(RangeError);
    expect(moneyToWords('999999999999.99', { case: 'upper' })).toMatch(/ CON 99\/100$/);
  });

  it('runs every money row of casos.csv', () => {
    const cases = readCases('money');
    expect(cases).toHaveLength(8);
    for (const { input, options, rawOptions, expected } of cases) {
      expect(moneyToWords(input, toOptions(options)), `${input} ${rawOptions}`).toBe(expected);
    }
  });

  it.each([
    ['21.00', `VEINTIÚN ${USD}`],
    ['2000000', `DOS MILLONES DE ${USD}`],
    ['1000000000', `MIL MILLONES DE ${USD}`],
    ['1500000', `UN MILLÓN QUINIENTOS MIL ${USD}`],
    ['1000001', `UN MILLÓN UN ${USD}`],
    ['0', `CERO ${USD}`],
    ['100', `CIEN ${USD}`],
  ])('integer part: %s → %s', (amount, expected) => {
    expect(moneyToWords(amount, { case: 'upper' })).toBe(expected);
  });

  it('FRACTION is the default, always two digits, and omitted for zero cents', () => {
    expect(moneyToWords('5.5', { case: 'upper' })).toBe(`CINCO ${USD} CON 50/100`);
    expect(moneyToWords('5.05', { case: 'upper' })).toBe(`CINCO ${USD} CON 05/100`);
    expect(moneyToWords('5.00', { case: 'upper' })).toBe(`CINCO ${USD}`);
    expect(moneyToWords('5.0', { case: 'upper', cents: 'WORDS' })).toBe(`CINCO ${USD}`);
  });

  it('WORDS uses singular for one cent and apocope before "centavos"', () => {
    expect(moneyToWords('1.01', { case: 'upper', cents: 'WORDS' })).toBe(
      'UN DÓLAR DE LOS ESTADOS UNIDOS DE AMÉRICA CON UN CENTAVO DE DÓLAR',
    );
    expect(moneyToWords('3.21', { case: 'upper', cents: 'WORDS' })).toBe(
      `TRES ${USD} CON VEINTIÚN CENTAVOS DE DÓLAR`,
    );
  });

  it('lower case keeps the capitals of the country name', () => {
    expect(moneyToWords('1.00')).toBe('un dólar de los Estados Unidos de América');
    expect(moneyToWords('2.50', { cents: 'WORDS' })).toBe(
      'dos dólares de los Estados Unidos de América con cincuenta centavos de dólar',
    );
  });

  it('upper output is the upper case of lower output (properties, 500 runs)', () => {
    const amount = fc
      .tuple(fc.integer({ min: 0, max: 999_999_999_999 }), fc.integer({ min: 0, max: 99 }))
      .map(([units, cents]) => `${String(units)}.${String(cents).padStart(2, '0')}`);
    fc.assert(
      fc.property(
        amount,
        fc.constantFrom('FRACTION' as const, 'WORDS' as const),
        (value, cents) => {
          const upper = moneyToWords(value, { case: 'upper', cents });
          expect(upper).toBe(moneyToWords(value, { cents }).toLocaleUpperCase('es-SV'));
          expect(upper).not.toMatch(/ {2}|^ | $/);
          const units = Number(value.split('.')[0]);
          expect(upper.startsWith(toWords(units, { apocope: true, case: 'upper' }))).toBe(true);
        },
      ),
      { numRuns: 500, seed: Number(process.env.FC_SEED ?? 42) },
    );
  });
});

describe('moneyToWords rejects out-of-domain options at runtime', () => {
  it('rejects an unknown cents format or currency', () => {
    expect(() => moneyToWords('1.50', { cents: 'fraction' as never })).toThrow(RangeError);
    expect(() => moneyToWords('1.50', { currency: 'EUR' as never })).toThrow(RangeError);
  });

  it('rejects a non-string amount', () => {
    expect(() => moneyToWords(5 as unknown as string)).toThrow(RangeError);
  });
});
