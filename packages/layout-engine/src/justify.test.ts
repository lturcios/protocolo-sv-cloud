import type { Run } from '@psv/domain';
import { FONT_IDS, type TypographyFamily } from '@psv/fonts';
import { loadFontBytes } from '@psv/fonts/node';
import fc from 'fast-check';
import { describe, expect, inject, it } from 'vitest';
import {
  breakParagraph,
  createFontRegistry,
  createMeasurer,
  positionLine,
  round4,
  tokenizeDoc,
  type BrokenParagraph,
  type PositionedLine,
  type PositionOptions,
} from './index.js';

const registry = createFontRegistry();
for (const id of FONT_IDS) registry.register(id, loadFontBytes(id));
const measurer = createMeasurer(registry);

const X_START = 25;
const X_END = 185; // 160 mm of usable width

const text = (value: string, style: { bold?: boolean; underline?: boolean } = {}): Run => ({
  kind: 'text',
  text: value,
  ...style,
});

function broken(runs: Run[], family: TypographyFamily = 'SERIF', usable = X_END - X_START) {
  const paragraph = tokenizeDoc({ paragraphs: [{ runs }] }).paragraphs[0];
  if (paragraph === undefined) throw new Error('no paragraph');
  return breakParagraph(paragraph, {
    measurer,
    family,
    sizePt: 12,
    usableWidthMm: usable,
    hyphenation: 'FORCED_ONLY',
  });
}

const options = (
  result: BrokenParagraph,
  overrides: Partial<PositionOptions> = {},
): PositionOptions => ({
  unitsPerEm: result.unitsPerEm,
  sizePt: 12,
  xStartMm: X_START,
  xEndMm: X_END,
  align: 'JUSTIFY',
  maxWordGapRatio: 3,
  blankFill: 'NONE',
  fillerMinMm: 3,
  ...overrides,
});

const position = (result: BrokenParagraph, overrides: Partial<PositionOptions> = {}) =>
  result.lines.map((line) => positionLine(line, options(result, overrides)));

const lastEnd = (line: PositionedLine) => {
  const last = line.words.at(-1);
  return last === undefined ? line.xStartMm : last.xMm + last.widthMm;
};

const LONG =
  'En la ciudad de San Miguel, a las diez horas del día quince de marzo de dos mil veintiséis, ' +
  'ante mí, notario de este domicilio, comparecen los señores que adelante se nombran, ' +
  'quienes me piden que haga constar en escritura pública el contrato siguiente.';

describe('positionLine (E03-T06, spec 06 §6.3)', () => {
  it('S19: in justified lines the last word ends at xEndMm ± 1e-4 (§7.7)', () => {
    const lines = position(broken([text(LONG)]));
    const justified = lines.filter((line) => line.justified);
    expect(justified.length).toBeGreaterThan(0);
    for (const line of justified) expect(Math.abs(lastEnd(line) - X_END)).toBeLessThanOrEqual(1e-4);
    expect(lines.every((line) => line.xStartMm === X_START && line.xEndMm === X_END)).toBe(true);
  });

  it('S19: the extra space is shared equally between the gaps', () => {
    const [first] = position(broken([text(LONG)]));
    const words = first?.words ?? [];
    const gaps = words
      .slice(1)
      .map((word, i) => word.xMm - ((words[i]?.xMm ?? 0) + (words[i]?.widthMm ?? 0)));
    // All spaces are the same font here, so every gap is the same up to the 4-decimal rounding.
    for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0] ?? 0, 3);
  });

  it('S20: the last line of a paragraph and lines ending in a break are not justified', () => {
    const result = broken([text('Primera parte'), { kind: 'break' }, text(LONG)]);
    const lines = position(result);
    expect(result.lines[0]?.end).toBe('BREAK');
    expect(lines[0]?.justified).toBe(false);
    expect(lines.at(-1)?.justified).toBe(false);
    expect(lines.at(-1)?.fillable).toBe(true);
    // Not justified ⇒ natural spaces: the first word starts at xStart and words keep their width.
    const breakLine = lines[0];
    expect(breakLine?.words[0]?.xMm).toBe(X_START);
    expect(lastEnd(breakLine as PositionedLine)).toBeLessThan(X_END - 10);
  });

  it('S21: a gap above maxWordGapRatio × space leaves the line aligned left and fillable', () => {
    // "aa bb" then a word that only fits on the next line: line 1 has a huge gap.
    const long = 'c'.repeat(60);
    const result = broken(
      [text(`aa bb ${long}`)],
      'MONO',
      30 * measurer.measure('x', { fontId: 'liberation-mono', sizePt: 12 }) * 2.1,
    );
    expect(result.lines[0]?.pieces.map((piece) => piece.text)).toEqual(['aa', 'bb']);
    const [first] = position(result);
    expect(first?.justified).toBe(false);
    expect(first?.fillable).toBe(true);
    expect(first?.words[0]?.xMm).toBe(X_START);
    // With a higher ratio the same line is justified.
    const [loose] = position(result, { maxWordGapRatio: 1000 });
    expect(loose?.justified).toBe(true);
  });

  it('a wrapped line with a single word is aligned left and fillable', () => {
    // 71 letters + " y" = 73 characters on a 72-character line: "y" wraps.
    const char = measurer.measure('x', { fontId: 'liberation-mono', sizePt: 12 });
    const result = broken([text(`${'x'.repeat(71)} y`)], 'MONO', 72 * char);
    const [first] = position(result);
    expect(result.lines[0]?.end).toBe('WRAP');
    expect(first?.words).toHaveLength(1);
    expect(first?.justified).toBe(false);
    expect(first?.fillable).toBe(true);
  });

  it('S22: align LEFT disables justification', () => {
    const lines = position(broken([text(LONG)]), { align: 'LEFT' });
    expect(lines.every((line) => !line.justified && line.fillable)).toBe(true);
    for (const line of lines) expect(line.words[0]?.xMm).toBe(X_START);
  });

  it('places mixed-style segments one after the other inside the word', () => {
    const result = broken([text('Juan', { bold: true }), text('ito Pérez')]);
    const [line] = position(result);
    const juanito = line?.words[0];
    expect(juanito?.text).toBe('Juanito');
    expect(juanito?.style).toEqual({ fontId: 'liberation-serif-bold', sizePt: 12 });
    const [bold, plain] = juanito?.segments ?? [];
    expect(bold).toMatchObject({ text: 'Juan', xMm: juanito?.xMm });
    expect(plain?.text).toBe('ito');
    expect(plain?.style).toEqual({ fontId: 'liberation-serif', sizePt: 12 });
    const boldWidth = measurer.measure('Juan', { fontId: 'liberation-serif-bold', sizePt: 12 });
    expect(plain?.xMm).toBeCloseTo((juanito?.xMm ?? 0) + boldWidth, 4);
    // A single-style word has no segments.
    expect(line?.words[1]?.segments).toBeUndefined();
  });

  it('keeps underline in the style, and marks forced-split fragments', () => {
    const result = broken([text('subrayado', { underline: true }), text(` ${'w'.repeat(200)}`)]);
    const lines = position(result);
    expect(lines[0]?.words[0]?.style).toEqual({
      fontId: 'liberation-serif',
      sizePt: 12,
      underline: true,
    });
    expect(lines[1]?.words[0]?.hyphenated).toBe(true);
    expect(lines[0]?.words[0]).not.toHaveProperty('hyphenated');
  });

  it('an empty line has no words and ends at xStart', () => {
    const [line] = position(broken([text('   ')]));
    expect(line).toMatchObject({
      words: [],
      justified: false,
      fillable: true,
      contentEndMm: X_START,
    });
  });

  it('rounds every coordinate to 4 decimals (spec 06 §5)', () => {
    for (const line of position(broken([text(LONG)]))) {
      for (const word of line.words) {
        expect(word.xMm).toBe(round4(word.xMm));
        expect(word.widthMm).toBe(round4(word.widthMm));
      }
      expect(line.contentEndMm).toBe(round4(line.contentEndMm));
    }
  });

  it('rejects xEnd not greater than xStart', () => {
    const result = broken([text('a')]);
    expect(() => position(result, { xEndMm: X_START })).toThrow(RangeError);
  });
});

describe('positions: properties (spec 06 §7.2, §7.3, §7.7)', () => {
  const wordArb = fc.string({
    unit: fc.constantFrom('a', 'm', 'W', 'i', 'l', 'Ñ', 'é', '.', ','),
    minLength: 1,
    maxLength: 14,
  });
  const runArb = fc
    .tuple(fc.array(wordArb, { minLength: 1, maxLength: 10 }), fc.boolean(), fc.boolean())
    .map(([words, bold, underline]): Run => ({
      kind: 'text',
      text: `${words.join(' ')} `,
      bold,
      underline,
    }));

  it('justified lines end at xEnd ± 1e-4; words grow strictly without overlap and stay inside (500 runs)', () => {
    fc.assert(
      fc.property(
        fc.array(runArb, { minLength: 1, maxLength: 10 }),
        fc.constantFrom<TypographyFamily>('MONO', 'SERIF', 'SANS'),
        fc.integer({ min: 40, max: 170 }),
        fc.constantFrom<'JUSTIFY' | 'LEFT'>('JUSTIFY', 'LEFT'),
        (runs, family, usable, align) => {
          const result = broken(runs, family, usable);
          for (const line of result.lines) {
            const placed = positionLine(line, options(result, { xEndMm: X_START + usable, align }));
            if (placed.justified) {
              expect(Math.abs(lastEnd(placed) - (X_START + usable))).toBeLessThanOrEqual(1e-4);
            }
            placed.words.forEach((word, i) => {
              const next = placed.words[i + 1];
              if (next !== undefined)
                expect(next.xMm).toBeGreaterThanOrEqual(word.xMm + word.widthMm);
              expect(word.xMm).toBeGreaterThanOrEqual(X_START);
              expect(word.xMm + word.widthMm).toBeLessThanOrEqual(X_START + usable + 1e-3);
            });
          }
        },
      ),
      { numRuns: 500, seed: inject('fcSeed') },
    );
  });
});
