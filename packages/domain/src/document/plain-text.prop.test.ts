import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  LINE_BREAK_CHAR,
  mapPlainToPm,
  mapPmToPlain,
  normalizeDoc,
  pmToResolvedDoc,
  toPlainText,
} from '../index.js';

const params = { numRuns: 500, seed: Number(process.env.FC_SEED ?? 42) };

// Spanish text plus every kind of whitespace the normalization handles and a combining accent.
// No character here expands when upper-cased, so every plain offset is a valid boundary.
const CHARS = [
  'a',
  'b',
  'ñ',
  'á',
  'É',
  'ü',
  ',',
  ' ',
  ' ',
  '\t',
  '\u00A0',
  '\u202F',
  '\n',
  'e\u0301',
];
const MARKS = ['bold', 'italic', 'underline', 'upper'] as const;

const textNode = fc
  .record({
    text: fc
      .array(fc.constantFrom(...CHARS), { minLength: 1, maxLength: 8 })
      .map((c) => c.join('')),
    marks: fc.subarray([...MARKS]),
  })
  .map(({ text, marks }) => ({
    type: 'text',
    text,
    ...(marks.length > 0 ? { marks: marks.map((type) => ({ type })) } : {}),
  }));

const inline = fc.oneof(
  { weight: 4, arbitrary: textNode },
  { weight: 1, arbitrary: fc.constant({ type: 'hardBreak' }) },
);
const pmDoc = fc.array(fc.array(inline, { maxLength: 6 }), { maxLength: 4 }).map((paragraphs) => ({
  type: 'doc',
  content: paragraphs.map((content) => ({ type: 'paragraph', content })),
}));

const optionsArb = fc.record({ keepNbsp: fc.boolean() });

describe('plain text properties (fast-check, 500 runs)', () => {
  it('S22: mapPmToPlain(mapPlainToPm(o)) = o for every offset', () => {
    fc.assert(
      fc.property(pmDoc, optionsArb, (pm, options) => {
        const plain = toPlainText(pmToResolvedDoc(pm), options);
        for (let o = 0; o <= plain.text.length; o++) {
          expect(mapPmToPlain(plain, mapPlainToPm(plain, o))).toBe(o);
        }
      }),
      params,
    );
  });

  it('both maps are monotonic and cover their whole range', () => {
    fc.assert(
      fc.property(pmDoc, (pm) => {
        const plain = toPlainText(pmToResolvedDoc(pm));
        for (let o = 1; o <= plain.text.length; o++) {
          expect(mapPlainToPm(plain, o)).toBeGreaterThan(mapPlainToPm(plain, o - 1));
        }
        for (let p = 1; p <= plain.pmSize; p++) {
          expect(mapPmToPlain(plain, p)).toBeGreaterThanOrEqual(mapPmToPlain(plain, p - 1));
        }
        expect(mapPmToPlain(plain, 0)).toBe(0);
        expect(mapPmToPlain(plain, plain.pmSize)).toBe(plain.text.length);
      }),
      params,
    );
  });

  it('the plain text equals the normalized runs and has no stray whitespace', () => {
    fc.assert(
      fc.property(pmDoc, optionsArb, (pm, options) => {
        const raw = pmToResolvedDoc(pm);
        const normalized = normalizeDoc(raw, options);
        const plain = toPlainText(raw, options);
        const fromRuns = normalized.paragraphs
          .map((p) => p.runs.map((r) => (r.kind === 'break' ? LINE_BREAK_CHAR : r.text)).join(''))
          .join('\n');
        expect(plain.text).toBe(fromRuns);
        for (const segment of plain.text.split(/[\n\u2028]/)) {
          expect(segment).not.toMatch(/^ | $| {2}|[\t\r]/);
          expect(segment).toBe(segment.normalize('NFC'));
          if (!options.keepNbsp) expect(segment).not.toMatch(/[\u00A0\u202F\u2007]/);
        }
        expect(
          normalized.paragraphs.every((p) =>
            p.runs.every((r) => r.kind === 'break' || r.text !== ''),
          ),
        ).toBe(true);
      }),
      params,
    );
  });

  it('normalizeDoc is idempotent', () => {
    fc.assert(
      fc.property(pmDoc, optionsArb, (pm, options) => {
        const once = normalizeDoc(pmToResolvedDoc(pm), options);
        expect(normalizeDoc(once, options)).toEqual(once);
      }),
      params,
    );
  });
});
