import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { toWords } from './index.js';

const params = { numRuns: 5000, seed: Number(process.env.FC_SEED ?? 42) };
const below1e12 = fc.integer({ min: 0, max: 999_999_999_999 });

// Independent reader of Spanish number words, used only to check toWords round-trips.
const VALUES: Readonly<Record<string, number>> = {
  cero: 0,
  un: 1,
  uno: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  trece: 13,
  catorce: 14,
  quince: 15,
  dieciséis: 16,
  diecisiete: 17,
  dieciocho: 18,
  diecinueve: 19,
  veinte: 20,
  veintiún: 21,
  veintiuno: 21,
  veintidós: 22,
  veintitrés: 23,
  veinticuatro: 24,
  veinticinco: 25,
  veintiséis: 26,
  veintisiete: 27,
  veintiocho: 28,
  veintinueve: 29,
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
  setenta: 70,
  ochenta: 80,
  noventa: 90,
  cien: 100,
  ciento: 100,
  doscientos: 200,
  trescientos: 300,
  cuatrocientos: 400,
  quinientos: 500,
  seiscientos: 600,
  setecientos: 700,
  ochocientos: 800,
  novecientos: 900,
  // Feminine forms (gender: 'f').
  una: 1,
  veintiuna: 21,
  doscientas: 200,
  trescientas: 300,
  cuatrocientas: 400,
  quinientas: 500,
  seiscientas: 600,
  setecientas: 700,
  ochocientas: 800,
  novecientas: 900,
};

function readWords(text: string): number {
  let millions = 0;
  let thousands = 0;
  let current = 0;
  for (const word of text.split(' ')) {
    if (word === 'y') continue;
    if (word === 'mil') {
      thousands += (current === 0 ? 1 : current) * 1000;
      current = 0;
    } else if (word === 'millón' || word === 'millones') {
      millions += (thousands + current) * 1_000_000;
      thousands = 0;
      current = 0;
    } else {
      const value = VALUES[word];
      if (value === undefined) throw new Error(`unknown word: ${word}`);
      current += value;
    }
  }
  return millions + thousands + current;
}

describe('toWords properties (fast-check, 5,000 runs)', () => {
  it('S2: never has double spaces, leading or trailing spaces', () => {
    fc.assert(
      fc.property(below1e12, (n) => {
        const words = toWords(n);
        expect(words).not.toMatch(/ {2}|^ | $/);
        expect(words).toMatch(/^[a-záéíóúñ ]+$/);
      }),
      params,
    );
  });

  it('round-trips: reading the words back gives n', () => {
    fc.assert(
      fc.property(below1e12, (n) => {
        expect(readWords(toWords(n))).toBe(n);
      }),
      params,
    );
  });

  it('upper case is the es-SV upper case of lower case, and bigint matches number', () => {
    fc.assert(
      fc.property(below1e12, (n) => {
        expect(toWords(n, { case: 'upper' })).toBe(toWords(n).toLocaleUpperCase('es-SV'));
        expect(toWords(BigInt(n))).toBe(toWords(n));
      }),
      params,
    );
  });
});

const optionsArb = fc.record({
  gender: fc.constantFrom('m' as const, 'f' as const),
  apocope: fc.boolean(),
});

describe('toWords option properties (fast-check, 5,000 runs)', () => {
  it('round-trips with any gender and apocope', () => {
    fc.assert(
      fc.property(below1e12, optionsArb, (n, options) => {
        const words = toWords(n, options);
        expect(words).not.toMatch(/ {2}|^ | $/);
        expect(readWords(words)).toBe(n);
      }),
      params,
    );
  });

  it('apocope never ends in "uno"; gender f never ends in "uno" or "ientos"', () => {
    fc.assert(
      fc.property(below1e12, optionsArb, (n, options) => {
        const words = toWords(n, options);
        if (options.apocope || options.gender === 'f') expect(words).not.toMatch(/uno$/);
        if (options.gender === 'f') expect(words).not.toMatch(/ientos$/);
      }),
      params,
    );
  });

  it('millions stay masculine and "mil" keeps the apocope with any options', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 999_999 }), optionsArb, (m, options) => {
        const words = toWords(m * 1_000_000, options);
        expect(words).toBe(toWords(m * 1_000_000));
        expect(words).not.toMatch(/ientas|una|veintiuna/);
      }),
      params,
    );
  });
});
