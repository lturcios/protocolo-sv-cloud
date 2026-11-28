import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { toWords } from './index.js';

interface Case {
  readonly input: string;
  readonly options: string;
  readonly expected: string;
}

// fixtures/num-letras/casos.csv (FR-LET-05): `funcion;entrada;opciones;esperado`.
const csv = readFileSync(
  new URL('../../../fixtures/num-letras/casos.csv', import.meta.url),
  'utf8',
);
const toWordsCases: Case[] = csv
  .split(/\r?\n/)
  .slice(1)
  .filter((line) => line.startsWith('toWords;'))
  .map((line) => {
    const [, input = '', options = '', expected = ''] = line.split(';');
    return { input, options, expected };
  });

// E02-T01 covers the rows without options and `case`; apocope/gender rows are E02-T02.
const t01Cases = toWordsCases.filter((c) => c.options === '' || c.options.startsWith('case='));

describe('toWords (DR-070, FR-LET-01)', () => {
  it.each([
    [0, 'cero'],
    [16, 'dieciséis'],
    [22, 'veintidós'],
    [100, 'cien'],
    [101, 'ciento uno'],
    [555, 'quinientos cincuenta y cinco'],
    [1000, 'mil'],
    [1001, 'mil uno'],
    [2000000, 'dos millones'],
    [1000000, 'un millón'],
  ])('S1: %i → %s', (n, expected) => {
    expect(toWords(n)).toBe(expected);
  });

  it('runs the toWords rows of casos.csv without options or with case', () => {
    expect(t01Cases.length).toBeGreaterThan(30);
    for (const { input, options, expected } of t01Cases) {
      const opts = options === 'case=upper' ? { case: 'upper' as const } : {};
      expect(toWords(Number(input), opts), `${input} ${options}`).toBe(expected);
    }
  });

  it.each([
    [10, 'diez'],
    [11, 'once'],
    [12, 'doce'],
    [13, 'trece'],
    [14, 'catorce'],
    [17, 'diecisiete'],
    [18, 'dieciocho'],
    [19, 'diecinueve'],
    [20, 'veinte'],
    [24, 'veinticuatro'],
    [25, 'veinticinco'],
    [27, 'veintisiete'],
    [28, 'veintiocho'],
    [29, 'veintinueve'],
    [40, 'cuarenta'],
    [58, 'cincuenta y ocho'],
    [67, 'sesenta y siete'],
    [76, 'setenta y seis'],
    [83, 'ochenta y tres'],
    [300, 'trescientos'],
    [400, 'cuatrocientos'],
    [600, 'seiscientos'],
    [800, 'ochocientos'],
    [110, 'ciento diez'],
    [121, 'ciento veintiuno'],
    [1100, 'mil cien'],
    [1121, 'mil ciento veintiuno'],
    [2000, 'dos mil'],
    [21021, 'veintiún mil veintiuno'],
    [41000, 'cuarenta y un mil'],
    [200001, 'doscientos mil uno'],
    [999999, 'novecientos noventa y nueve mil novecientos noventa y nueve'],
    [1000001, 'un millón uno'],
    [1001000, 'un millón mil'],
    [31000000, 'treinta y un millones'],
    [101000000, 'ciento un millones'],
    [1000000000, 'mil millones'],
    [1001000000, 'mil un millones'],
    [21000000000, 'veintiún mil millones'],
    [2500000000, 'dos mil quinientos millones'],
  ])('%i → %s', (n, expected) => {
    expect(toWords(n)).toBe(expected);
  });

  it('handles the largest value below 10^12', () => {
    expect(toWords(999_999_999_999)).toBe(
      'novecientos noventa y nueve mil novecientos noventa y nueve millones novecientos noventa y nueve mil novecientos noventa y nueve',
    );
  });

  it('accepts bigint with the same result as number', () => {
    expect(toWords(123456789n)).toBe(toWords(123456789));
    expect(toWords(999_999_999_999n)).toBe(toWords(999_999_999_999));
  });

  it('upper-cases keeping the accents (es-SV)', () => {
    expect(toWords(22, { case: 'upper' })).toBe('VEINTIDÓS');
    expect(toWords(1000000, { case: 'upper' })).toBe('UN MILLÓN');
    expect(toWords(16, { case: 'lower' })).toBe('dieciséis');
  });

  it.each([-1, 1e12, 10 ** 13, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'S3: rejects %d with RangeError',
    (n) => {
      expect(() => toWords(n)).toThrow(RangeError);
    },
  );

  it('S3: rejects negative or too large bigint with RangeError', () => {
    expect(() => toWords(-1n)).toThrow(RangeError);
    expect(() => toWords(1_000_000_000_000n)).toThrow(RangeError);
  });
});
