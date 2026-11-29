import { LINE_BREAK_CHAR, type ResolvedDoc, type Run } from '@psv/domain';
import { FONT_IDS, type TypographyFamily } from '@psv/fonts';
import { loadFontBytes } from '@psv/fonts/node';
import fc from 'fast-check';
import { describe, expect, inject, it } from 'vitest';
import {
  breakParagraph,
  createFontRegistry,
  createMeasurer,
  openFontkit,
  tokenizeDoc,
  unitsToMm,
  type BreakOptions,
  type BrokenParagraph,
  type OpenFont,
  type TokenParagraph,
} from './index.js';

const registry = createFontRegistry();
for (const id of FONT_IDS) registry.register(id, loadFontBytes(id));
const measurer = createMeasurer(registry);

/** Width of one Liberation Mono character at `sizePt`, in mm. */
const monoChar = (sizePt: number) => measurer.measure('x', { fontId: 'liberation-mono', sizePt });

const paragraphOf = (...runs: Run[]): TokenParagraph => {
  const paragraph = tokenizeDoc({ paragraphs: [{ runs }] }).paragraphs[0];
  if (paragraph === undefined) throw new Error('no paragraph');
  return paragraph;
};
const text = (value: string, style: { bold?: boolean; italic?: boolean } = {}): Run => ({
  kind: 'text',
  text: value,
  ...style,
});
const BREAK: Run = { kind: 'break' };

const monoOptions = (chars: number, overrides: Partial<BreakOptions> = {}): BreakOptions => ({
  measurer,
  family: 'MONO',
  sizePt: 12,
  usableWidthMm: chars * monoChar(12),
  hyphenation: 'FORCED_ONLY',
  ...overrides,
});

const lineTexts = (result: BrokenParagraph) =>
  result.lines.map((line) => line.pieces.map((piece) => piece.text).join(' '));

const widthMm = (result: BrokenParagraph, units: number, sizePt: number) =>
  unitsToMm(units, result.unitsPerEm, sizePt);

describe('breakParagraph (E03-T05, spec 06 §6.2)', () => {
  // N = 17: three 5-letter words take 5+1+5+1+5 = 17 characters, exactly the line.
  it('S16 (a): 5-letter words, 2N+1 characters, width of exactly N mono characters', () => {
    const n = 17;
    const words = ['uno01', 'dos02', 'tre03', 'cua04', 'cin05', 'sei06'];
    const source = words.join(' ');
    expect(source).toHaveLength(2 * n + 1);
    // Expected: k words fit when 5k + (k - 1) ≤ N → k = 3; 6 words → 2 full lines.
    const perLine = Math.floor((n + 1) / 6);
    const expected = Math.ceil(words.length / perLine);
    const result = breakParagraph(paragraphOf(text(source)), monoOptions(n));
    expect(result.lines).toHaveLength(expected);
    expect(lineTexts(result)).toEqual(['uno01 dos02 tre03', 'cua04 cin05 sei06']);
    // Each line is exactly full: the boundary is "≤", not "<".
    for (const line of result.lines)
      expect(widthMm(result, line.widthUnits, 12)).toBeCloseTo(n * monoChar(12), 9);
    expect(result.warnings).toEqual([]);
  });

  it('S16 (a): one character less wraps the third word', () => {
    const result = breakParagraph(
      paragraphOf(text('uno01 dos02 tre03 cua04 cin05 sei06')),
      monoOptions(16),
    );
    expect(lineTexts(result)).toEqual(['uno01 dos02', 'tre03 cua04', 'cin05 sei06']);
  });

  it('S16 (b): one word of 2N+1 characters without spaces is split by force', () => {
    const n = 17;
    const word = 'a'.repeat(2 * n + 1);
    const result = breakParagraph(paragraphOf(text(word)), monoOptions(n));
    // Every fragment but the last holds N-1 letters plus "-": 16 + 16 + 3 = 35.
    expect(lineTexts(result)).toEqual([`${'a'.repeat(n - 1)}-`, `${'a'.repeat(n - 1)}-`, 'aaa']);
  });

  it('S17: a word longer than the line is split with "-" and emits WORD_TOO_LONG', () => {
    const result = breakParagraph(
      paragraphOf(text('el otorrinolaringólogo compareció')),
      monoOptions(8),
    );
    expect(lineTexts(result)).toEqual(['el', 'otorrin-', 'olaring-', 'ólogo', 'compare-', 'ció']);
    expect(result.warnings).toEqual([
      { code: 'WORD_TOO_LONG', word: 'otorrinolaringólogo', lineIndex: 1 },
      { code: 'WORD_TOO_LONG', word: 'compareció', lineIndex: 4 },
    ]);
    const pieces = result.lines.flatMap((line) => line.pieces);
    expect(pieces.filter((piece) => piece.hyphenated).map((piece) => piece.text)).toEqual([
      'otorrin-',
      'olaring-',
      'compare-',
    ]);
    // The hyphen counts in the width and is not part of the source offsets.
    const first = result.lines[1]?.pieces[0];
    expect(first).toMatchObject({ from: 3, to: 10 });
    for (const line of result.lines) {
      expect(widthMm(result, line.widthUnits, 12)).toBeLessThanOrEqual(8 * monoChar(12) + 1e-9);
    }
  });

  it('a split fragment keeps the style of each character; the hyphen takes the last style', () => {
    const result = breakParagraph(
      paragraphOf(text('abcd', { bold: true }), text('efghij')),
      monoOptions(5),
    );
    const piece = result.lines[0]?.pieces[0];
    expect(piece?.text).toBe('abcd-');
    expect(piece?.segments.map((segment) => [segment.text, segment.fontId])).toEqual([
      ['abcd-', 'liberation-mono-bold'],
    ]);
    const next = result.lines[1]?.pieces[0];
    expect(next?.segments.map((segment) => [segment.text, segment.fontId])).toEqual([
      ['efgh-', 'liberation-mono'],
    ]);
  });

  it('hyphenation NONE: the long word is placed whole (overflow) and warned', () => {
    const result = breakParagraph(
      paragraphOf(text('el otorrinolaringólogo vino')),
      monoOptions(8, { hyphenation: 'NONE' }),
    );
    expect(lineTexts(result)).toEqual(['el', 'otorrinolaringólogo', 'vino']);
    expect(result.warnings).toEqual([
      { code: 'WORD_TOO_LONG', word: 'otorrinolaringólogo', lineIndex: 1 },
    ]);
  });

  it('never splits a surrogate pair or a letter from its combining mark', () => {
    const accent = String.fromCharCode(0x301);
    const word = `ab😀c${'q' + accent}de😀fgh`;
    const result = breakParagraph(paragraphOf(text(word)), monoOptions(4));
    const fragments = result.lines.map((line) => line.pieces[0]?.text.replace(/-$/u, '') ?? '');
    expect(fragments.join('')).toBe(word.normalize('NFC'));
    for (const fragment of fragments) {
      expect(fragment.codePointAt(fragment.length - 1)).not.toBe(0xd83d);
      expect(fragment.startsWith(accent)).toBe(false);
    }
  });

  it('a forced break ends the line even with room left; consecutive breaks give an empty line', () => {
    const result = breakParagraph(
      paragraphOf(text('uno'), BREAK, text('dos'), BREAK, BREAK, text('tres')),
      monoOptions(40),
    );
    expect(lineTexts(result)).toEqual(['uno', 'dos', '', 'tres']);
    expect(result.lines.map((line) => line.end)).toEqual(['BREAK', 'BREAK', 'BREAK', 'PARAGRAPH']);
    expect(result.lines[2]).toMatchObject({ from: 8, to: 8, widthUnits: 0 });
  });

  it('an empty paragraph gives one empty line; a trailing break gives an empty last line', () => {
    expect(lineTexts(breakParagraph(paragraphOf(text('  ')), monoOptions(10)))).toEqual(['']);
    const trailing = breakParagraph(paragraphOf(text('fin'), BREAK), monoOptions(10));
    expect(lineTexts(trailing)).toEqual(['fin', '']);
    expect(trailing.lines.map((line) => line.end)).toEqual(['BREAK', 'PARAGRAPH']);
  });

  it('wrapped lines end with WRAP and the space takes the style of the previous word', () => {
    const result = breakParagraph(
      paragraphOf(text('Juan', { bold: true }), text(' Pérez y Juana')),
      { ...monoOptions(12), family: 'SERIF' },
    );
    const [juan] = result.lines[0]?.pieces ?? [];
    const boldSpace = measurer.measureWord(' ', { fontId: 'liberation-serif-bold', sizePt: 12 });
    expect(juan?.spaceAfterUnits).toBe(boldSpace.units);
    expect(result.lines.at(-1)?.pieces.at(-1)?.spaceAfterUnits).toBe(0);
    expect(result.lines.slice(0, -1).every((line) => line.end === 'WRAP')).toBe(true);
  });

  it('measures each segment in its own font (bold is wider in Sans)', () => {
    const plain = breakParagraph(paragraphOf(text('Escritura')), {
      ...monoOptions(80),
      family: 'SANS',
    });
    const bold = breakParagraph(paragraphOf(text('Escritura', { bold: true })), {
      ...monoOptions(80),
      family: 'SANS',
    });
    expect(bold.lines[0]?.widthUnits).toBeGreaterThan(plain.lines[0]?.widthUnits ?? 0);
  });

  it('rejects fonts of one family with different unitsPerEm (widths would not add up)', () => {
    // The second font opened (bold) reports another unitsPerEm.
    let count = 0;
    const openFont: OpenFont = (bytes) => {
      const real = openFontkit(bytes);
      count++;
      return {
        unitsPerEm: count === 2 ? 1000 : real.unitsPerEm,
        hasGlyphForCodePoint: (cp) => real.hasGlyphForCodePoint(cp),
        glyphForCodePoint: (cp) => real.glyphForCodePoint(cp),
      };
    };
    const mixed = createFontRegistry({ openFont });
    mixed.register('liberation-mono', loadFontBytes('liberation-mono'));
    mixed.register('liberation-mono-bold', loadFontBytes('liberation-mono-bold'));
    expect(() =>
      breakParagraph(paragraphOf(text('a', { bold: true }), text(' b')), {
        ...monoOptions(10),
        measurer: createMeasurer(mixed),
      }),
    ).toThrow(/unitsPerEm/);
  });

  it('rejects a usable width that is not positive', () => {
    expect(() => breakParagraph(paragraphOf(text('a')), monoOptions(0))).toThrow(RangeError);
  });
});

describe('width invariant (spec 06 §7.2) and text conservation (§7.1)', () => {
  const families: TypographyFamily[] = ['MONO', 'SERIF', 'SANS'];
  const wordArb = fc.string({
    unit: fc.constantFrom('a', 'm', 'W', 'i', 'l', 'Ñ', 'é', '1', '.', ',', '—', '“'),
    minLength: 1,
    maxLength: 30,
  });
  const runArb: fc.Arbitrary<Run> = fc.oneof(
    { weight: 1, arbitrary: fc.constant(BREAK) },
    {
      weight: 8,
      arbitrary: fc
        .tuple(fc.array(wordArb, { minLength: 1, maxLength: 8 }), fc.boolean(), fc.boolean())
        .map(([words, bold, italic]): Run => ({
          kind: 'text',
          text: `${words.join(' ')} `,
          bold,
          italic,
        })),
    },
  );

  it('S18: every line fits the usable width (+1e-3 mm); the text is conserved (500 runs)', () => {
    fc.assert(
      fc.property(
        fc.array(runArb, { maxLength: 12 }),
        fc.constantFrom(...families),
        fc.integer({ min: 16, max: 32 }).map((half) => half / 2),
        fc.integer({ min: 15, max: 180 }),
        (runs, family, sizePt, usableWidthMm) => {
          const doc: ResolvedDoc = { paragraphs: [{ runs }] };
          const tokenized = tokenizeDoc(doc);
          const paragraph = tokenized.paragraphs[0];
          if (paragraph === undefined) return;
          const result = breakParagraph(paragraph, {
            measurer,
            family,
            sizePt,
            usableWidthMm,
            hyphenation: 'FORCED_ONLY',
          });
          for (const line of result.lines) {
            const pieces = line.pieces.reduce(
              (total, piece) => total + piece.widthUnits + piece.spaceAfterUnits,
              0,
            );
            expect(pieces).toBe(line.widthUnits);
            expect(widthMm(result, line.widthUnits, sizePt)).toBeLessThanOrEqual(
              usableWidthMm + 1e-3,
            );
          }
          expect(rebuildParagraph(result)).toBe(tokenized.text);
        },
      ),
      { numRuns: 500, seed: inject('fcSeed') },
    );
  });
});

/**
 * §7.1: lines of a paragraph joined by a space, or by LINE_BREAK_CHAR after a forced break;
 * a forced-split fragment loses its hyphen and joins the next line without a space.
 */
function rebuildParagraph(result: BrokenParagraph): string {
  let out = '';
  result.lines.forEach((line, index) => {
    const previous = result.lines[index - 1];
    if (previous !== undefined) {
      const lastPiece = previous.pieces.at(-1);
      if (previous.end === 'BREAK') out += LINE_BREAK_CHAR;
      else if (lastPiece?.hyphenated !== true) out += ' ';
    }
    out += line.pieces
      .map((piece) => (piece.hyphenated ? piece.text.slice(0, -1) : piece.text))
      .join(' ');
  });
  return out;
}

describe('usable width below one character (layout-qa A2)', () => {
  it('never produces an empty piece: a single character that cannot fit overflows alone', () => {
    const result = breakParagraph(paragraphOf(text('abc')), monoOptions(0.8));
    expect(lineTexts(result)).toEqual(['a-', 'b-', 'c']);
    expect(
      result.lines.every((line) => line.pieces.every((piece) => piece.segments.length > 0)),
    ).toBe(true);
    expect(result.warnings).toEqual([{ code: 'WORD_TOO_LONG', word: 'abc', lineIndex: 0 }]);
  });
});
