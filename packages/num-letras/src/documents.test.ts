import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { digitsToWords, folioToWords, toWords } from './index.js';
import { readCases } from './test/casos.js';

// Every document number here is fictional.

describe('digitsToWords (DR-073, FR-LET-04)', () => {
  it('S16: "01234567-8" digit by digit with "guion"', () => {
    expect(digitsToWords('01234567-8')).toBe(
      'cero uno dos tres cuatro cinco seis siete guion ocho',
    );
  });

  it('runs every digits row of casos.csv', () => {
    const cases = readCases('digits');
    expect(cases).toHaveLength(3);
    for (const { input, expected } of cases) {
      expect(digitsToWords(input), input).toBe(expected);
    }
  });

  it('spells passport letters in upper case', () => {
    expect(digitsToWords('ab-12')).toBe('A B guion uno dos');
  });

  it('reads the hyphen with another configured word', () => {
    expect(digitsToWords('1-2', { hyphenWord: 'menos' })).toBe('uno menos dos');
  });

  it('upper case', () => {
    expect(digitsToWords('A1-0', { case: 'upper' })).toBe('A UNO GUION CERO');
  });

  it.each(['', '-123', '123-', '12--3', '12 34', '12.34', '12/34', 'Ñ12', '١٢'])(
    'rejects %j with RangeError without echoing it',
    (doc) => {
      try {
        digitsToWords(doc);
        throw new Error('expected RangeError');
      } catch (error) {
        expect(error).toBeInstanceOf(RangeError);
        if (doc.length > 1) expect((error as Error).message).not.toContain(doc);
      }
    },
  );

  it('properties: one word per character, digits match toWords (500 runs)', () => {
    const doc = fc
      .array(fc.constantFrom(...'0123456789'.split(''), 'A', 'Z'), { minLength: 1, maxLength: 6 })
      .chain((first) =>
        fc
          .array(fc.constantFrom(...'0123456789'.split('')), { minLength: 1, maxLength: 6 })
          .map((second) => `${first.join('')}-${second.join('')}`),
      );
    fc.assert(
      fc.property(doc, (value) => {
        const words = digitsToWords(value).split(' ');
        expect(words).toHaveLength(value.length);
        [...value].forEach((char, i) => {
          const word = words[i];
          if (/\d/.test(char)) expect(word).toBe(toWords(Number(char)));
          else if (char === '-') expect(word).toBe('guion');
          else expect(word).toBe(char);
        });
      }),
      { numRuns: 500, seed: Number(process.env.FC_SEED ?? 42) },
    );
  });
});

describe('folioToWords (DR-074)', () => {
  it('S17: 22 → "VEINTIDÓS"; 100 → "CIEN"', () => {
    expect(folioToWords(22)).toBe('VEINTIDÓS');
    expect(folioToWords(100)).toBe('CIEN');
  });

  it('runs every folio row of casos.csv', () => {
    const cases = readCases('folio');
    expect(cases).toHaveLength(5);
    for (const { input, expected } of cases) {
      expect(folioToWords(Number(input)), input).toBe(expected);
    }
  });

  it('has no apocope', () => {
    expect(folioToWords(21)).toBe('VEINTIUNO');
    expect(folioToWords(31)).toBe('TREINTA Y UNO');
    expect(folioToWords(1001)).toBe('MIL UNO');
  });

  it.each([0, -1, 2.5, Number.NaN])('rejects folio %d with RangeError', (n) => {
    expect(() => folioToWords(n)).toThrow(RangeError);
  });
});

describe('hyphen reading configured by the notary (§G)', () => {
  it('uses the configured word', () => {
    expect(digitsToWords('1-2', { hyphenWord: 'raya' })).toBe('uno raya dos');
    expect(digitsToWords('1-2', { hyphenWord: 'guion' })).toBe('uno guion dos');
  });

  it.each(['', ' ', '-', '2', 'guion!'])('rejects the hyphen word %j', (hyphenWord) => {
    expect(() => digitsToWords('1-2', { hyphenWord })).toThrow(RangeError);
  });
});
