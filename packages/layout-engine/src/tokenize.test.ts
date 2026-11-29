import { LINE_BREAK_CHAR, toPlainText, type ResolvedDoc, type Run } from '@psv/domain';
import fc from 'fast-check';
import { describe, expect, inject, it } from 'vitest';
import { spaceStyleAfter, tokenizeDoc, type TokenizedDoc, type Word } from './index.js';

const NEWLINE = String.fromCharCode(10);
const SPACE_NOT_BEFORE_MARK = new RegExp(` (?!${String.fromCharCode(92)}p{M})`, 'u');
const PLAIN = { bold: false, italic: false, underline: false };
const BOLD = { ...PLAIN, bold: true };

const doc = (...paragraphs: Run[][]): ResolvedDoc => ({
  paragraphs: paragraphs.map((runs) => ({ runs })),
});
const text = (value: string, style: Partial<typeof PLAIN> & { upper?: boolean } = {}): Run => ({
  kind: 'text',
  text: value,
  ...style,
});
const BREAK: Run = { kind: 'break' };

const words = (tokenized: TokenizedDoc, paragraph = 0): Word[] =>
  (tokenized.paragraphs[paragraph]?.items ?? []).filter(
    (item): item is Word => item.kind === 'word',
  );

/** Words joined by one space; a break joins without spaces; paragraphs by a newline. */
function rebuild(tokenized: TokenizedDoc): string {
  return tokenized.paragraphs
    .map((paragraph) => {
      let out = '';
      let previous: 'word' | 'break' | null = null;
      for (const item of paragraph.items) {
        if (item.kind === 'break') out += LINE_BREAK_CHAR;
        else out += (previous === 'word' ? ' ' : '') + item.text;
        previous = item.kind;
      }
      return out;
    })
    .join(NEWLINE);
}

describe('tokenizeDoc (E03-T04, spec 06 §6.1)', () => {
  it('S13: "Juan" bold + "ito " + "Pérez" → "Juanito" with 2 segments, and "Pérez"', () => {
    const result = tokenizeDoc(doc([text('Juan', { bold: true }), text('ito '), text('Pérez')]));
    const [juanito, perez] = words(result);
    expect(words(result)).toHaveLength(2);
    expect(juanito?.text).toBe('Juanito');
    expect(juanito?.segments).toEqual([
      { text: 'Juan', style: BOLD, from: 0, to: 4 },
      { text: 'ito', style: PLAIN, from: 4, to: 7 },
    ]);
    expect(perez).toMatchObject({ text: 'Pérez', from: 8, to: 13 });
    expect(perez?.segments).toEqual([{ text: 'Pérez', style: PLAIN, from: 8, to: 13 }]);
  });

  it('S14: words joined by spaces rebuild the normalized plain text; each knows [from, to)', () => {
    const raw = doc(
      [text('  En la ciudad de  '), text('San Miguel', { bold: true }), text(',  a las ')],
      [text('diez', { underline: true }), BREAK, text(' horas ')],
    );
    const result = tokenizeDoc(raw);
    const plain = toPlainText(raw).text;
    expect(result.text).toBe(plain);
    expect(rebuild(result)).toBe(plain);
    for (const paragraph of result.paragraphs) {
      for (const item of paragraph.items) {
        if (item.kind === 'word') expect(plain.slice(item.from, item.to)).toBe(item.text);
      }
    }
  });

  it('S15: a break is a marker that ends the line, with its plain offset', () => {
    const result = tokenizeDoc(doc([text('uno'), BREAK, text('dos'), BREAK, BREAK, text('tres')]));
    const kinds = result.paragraphs[0]?.items.map((item) => item.kind);
    expect(kinds).toEqual(['word', 'break', 'word', 'break', 'break', 'word']);
    const breaks = result.paragraphs[0]?.items.filter((item) => item.kind === 'break');
    expect(breaks?.map((item) => item.from)).toEqual([3, 7, 8]);
    expect(result.text.charAt(3)).toBe(LINE_BREAK_CHAR);
  });

  it('applies the normalization of @psv/domain (NFC, collapsed spaces, upper)', () => {
    const decomposed = 'Pe' + String.fromCharCode(0x301) + 'rez';
    const result = tokenizeDoc(doc([text(`  señor   ${decomposed} `, { upper: true })]));
    expect(words(result).map((word) => word.text)).toEqual(['SEÑOR', 'PÉREZ']);
  });

  it('keeps a no-break space inside the word when keepNbsp is set', () => {
    const nbsp = String.fromCharCode(0xa0);
    const raw = doc([text(`Art.${nbsp}17 de la ley`)]);
    expect(words(tokenizeDoc(raw)).map((word) => word.text)).toEqual([
      'Art.',
      '17',
      'de',
      'la',
      'ley',
    ]);
    expect(words(tokenizeDoc(raw, { keepNbsp: true }))[0]?.text).toBe(`Art.${nbsp}17`);
  });

  it('merges adjacent runs with the same style into one segment', () => {
    const result = tokenizeDoc(doc([text('Proto', { bold: true }), text('colo', { bold: true })]));
    expect(words(result)[0]?.segments).toEqual([
      { text: 'Protocolo', style: BOLD, from: 0, to: 9 },
    ]);
  });

  it('offsets continue across paragraphs (one newline between them)', () => {
    const result = tokenizeDoc(doc([text('primero')], [text('segundo')]));
    expect(result.paragraphs.map((paragraph) => [paragraph.from, paragraph.to])).toEqual([
      [0, 7],
      [8, 15],
    ]);
    expect(words(result, 1)[0]).toMatchObject({ text: 'segundo', from: 8, to: 15 });
  });

  it('an empty paragraph has no items and keeps its offset; align is kept', () => {
    const raw: ResolvedDoc = {
      paragraphs: [{ runs: [text('a')] }, { align: 'CENTER', runs: [text('   ')] }],
    };
    const result = tokenizeDoc(raw);
    expect(result.paragraphs[1]).toEqual({ index: 1, align: 'CENTER', items: [], from: 2, to: 2 });
    expect(result.paragraphs[0]).not.toHaveProperty('align');
  });

  it('an empty document has no paragraphs', () => {
    expect(tokenizeDoc({ paragraphs: [] })).toEqual({ text: '', paragraphs: [] });
  });

  it('spaceStyleAfter: the space takes the style of the previous word (its last segment)', () => {
    const result = tokenizeDoc(doc([text('Juan', { bold: true }), text(' ito'), text(' Pérez')]));
    const [juan, ito] = words(result);
    expect(juan === undefined ? null : spaceStyleAfter(juan)).toEqual(BOLD);
    expect(ito === undefined ? null : spaceStyleAfter(ito)).toEqual(PLAIN);
  });

  const runArb: fc.Arbitrary<Run> = fc.oneof(
    { weight: 1, arbitrary: fc.constant(BREAK) },
    {
      weight: 6,
      arbitrary: fc.record(
        {
          kind: fc.constant('text' as const),
          text: fc.string({
            unit: fc.constantFrom(
              'a',
              'Ñ',
              'é',
              ' ',
              ' ',
              String.fromCharCode(9),
              String.fromCharCode(0xa0),
              String.fromCharCode(0x301),
              ' ' + String.fromCharCode(0x308),
              'ß',
              '😀',
              '1',
              '-',
            ),
            maxLength: 12,
          }),
          bold: fc.boolean(),
          italic: fc.boolean(),
          underline: fc.boolean(),
          upper: fc.boolean(),
        },
        { requiredKeys: ['kind', 'text'] },
      ),
    },
  );
  const docArb = fc
    .array(fc.array(runArb, { maxLength: 6 }), { maxLength: 4 })
    .map((paragraphs): ResolvedDoc => ({ paragraphs: paragraphs.map((runs) => ({ runs })) }));

  it('S14 property: rebuild = plain text of @psv/domain; words, segments and offsets agree (500 runs)', () => {
    fc.assert(
      fc.property(docArb, fc.boolean(), (raw, keepNbsp) => {
        const result = tokenizeDoc(raw, { keepNbsp });
        const plain = toPlainText(raw, { keepNbsp }).text;
        expect(result.text).toBe(plain);
        expect(rebuild(result)).toBe(plain);
        for (const paragraph of result.paragraphs) {
          expect(plain.slice(paragraph.from, paragraph.to).includes(NEWLINE)).toBe(false);
          for (const item of paragraph.items) {
            if (item.kind === 'break') {
              expect(plain.charAt(item.from)).toBe(LINE_BREAK_CHAR);
              continue;
            }
            // A space inside a word only before a combining mark (one cluster, layout-qa B1).
            expect(SPACE_NOT_BEFORE_MARK.test(item.text)).toBe(false);
            expect(item.text.length).toBeGreaterThan(0);
            expect(plain.slice(item.from, item.to)).toBe(item.text);
            expect(item.segments.map((segment) => segment.text).join('')).toBe(item.text);
            for (const segment of item.segments) {
              expect(plain.slice(segment.from, segment.to)).toBe(segment.text);
            }
          }
        }
      }),
      { numRuns: 500, seed: inject('fcSeed') },
    );
  });
});

describe('space + combining mark (layout-qa B1)', () => {
  // @psv/domain keeps a space followed by a combining mark as one character cluster (it is not
  // collapsed or trimmed), so that space must not separate words either.
  const mark = String.fromCharCode(0x301);

  it('a double space before a mark keeps the second space in the next word', () => {
    const raw = doc([text(`a  ${mark}b`)]);
    const result = tokenizeDoc(raw);
    expect(result.text).toBe(toPlainText(raw).text);
    expect(words(result).map((word) => word.text)).toEqual(['a', ` ${mark}b`]);
    expect(rebuild(result)).toBe(result.text);
  });

  it('a single space before a mark joins both sides into one word', () => {
    const raw = doc([text(`a ${mark}b`)]);
    expect(words(tokenizeDoc(raw)).map((word) => word.text)).toEqual([`a ${mark}b`]);
  });

  it('a paragraph that starts with space + mark keeps it', () => {
    const raw = doc([text(` ${mark}b`)]);
    const result = tokenizeDoc(raw);
    expect(result.text).toBe(toPlainText(raw).text);
    expect(words(result)[0]).toMatchObject({ text: ` ${mark}b`, from: 0, to: 3 });
  });
});
