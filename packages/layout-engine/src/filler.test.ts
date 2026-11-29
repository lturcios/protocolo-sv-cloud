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
  type PositionOptions,
} from './index.js';

const registry = createFontRegistry();
for (const id of FONT_IDS) registry.register(id, loadFontBytes(id));
const measurer = createMeasurer(registry);
const serif12 = { fontId: 'liberation-serif', sizePt: 12 } as const;

const X_START = 25;

const text = (value: string, style: { bold?: boolean } = {}): Run => ({
  kind: 'text',
  text: value,
  ...style,
});

function broken(runs: Run[], usable: number, family: TypographyFamily = 'SERIF') {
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

const place = (result: BrokenParagraph, usable: number, overrides: Partial<PositionOptions> = {}) =>
  result.lines.map((line) =>
    positionLine(line, {
      unitsPerEm: result.unitsPerEm,
      sizePt: 12,
      xStartMm: X_START,
      xEndMm: X_START + usable,
      align: 'JUSTIFY',
      maxWordGapRatio: 3,
      blankFill: 'DASHES',
      fillerMinMm: 3,
      ...overrides,
    }),
  );

describe('blank fill (E03-T07, spec 06 §6.4, DR-040)', () => {
  const phrase = 'fin de párrafo';
  const usable = round4(measurer.measure(phrase, serif12)) + 40; // 40 mm free after the text

  it('S23: last line with 40 mm free and DASHES → filler from word end + space to xEnd', () => {
    const [line] = place(broken([text(phrase)], usable), usable);
    const space = measurer.measure(' ', serif12);
    // xMm and widthMm are each rounded to 4 decimals, so their sum may differ by 1e-4.
    expect(Math.abs((line?.contentEndMm ?? 0) - (X_START + usable - 40))).toBeLessThanOrEqual(
      1e-4 + 1e-9,
    );
    expect(line?.filler).toEqual({
      fromMm: round4((line?.contentEndMm ?? 0) + space),
      toMm: X_START + usable,
      kind: 'DASHES',
    });
    expect(line).not.toHaveProperty('leadingFiller');
  });

  it('the space before the filler takes the style of the last word', () => {
    const [line] = place(
      broken([text('fin de '), text('párrafo', { bold: true })], usable),
      usable,
    );
    const boldSpace = measurer.measure(' ', { fontId: 'liberation-serif-bold', sizePt: 12 });
    expect(line?.filler?.fromMm).toBe(round4((line?.contentEndMm ?? 0) + boldSpace));
  });

  it('LINE gives the same range with kind LINE; NONE gives no filler', () => {
    const [withLine] = place(broken([text(phrase)], usable), usable, { blankFill: 'LINE' });
    expect(withLine?.filler?.kind).toBe('LINE');
    const [none] = place(broken([text(phrase)], usable), usable, { blankFill: 'NONE' });
    expect(none).not.toHaveProperty('filler');
  });

  it('S24: free space below fillerMinMm → no filler; exactly the minimum → filler', () => {
    const [line] = place(broken([text(phrase)], usable), usable);
    const length = (line?.filler?.toMm ?? 0) - (line?.filler?.fromMm ?? 0);
    const [below] = place(broken([text(phrase)], usable), usable, { fillerMinMm: length + 1e-3 });
    expect(below).not.toHaveProperty('filler');
    const [exact] = place(broken([text(phrase)], usable), usable, { fillerMinMm: length });
    expect(exact?.filler).toBeDefined();
    // A line with only 2 mm free never gets a filler with the default 3 mm.
    const tight = round4(measurer.measure(phrase, serif12)) + 2;
    const [short] = place(broken([text(phrase)], tight), tight);
    expect(short).not.toHaveProperty('filler');
  });

  it('justified lines get no filler; wrapped lines left aligned by the gap ratio do', () => {
    const long =
      'En la ciudad de San Miguel, a las diez horas del día quince de marzo de dos mil veintiséis, ' +
      'ante mí, notario de este domicilio, comparecen los señores que adelante se nombran.';
    const lines = place(broken([text(long)], 160), 160);
    for (const line of lines.filter((candidate) => candidate.justified)) {
      expect(line).not.toHaveProperty('filler');
    }
    expect(lines.at(-1)?.filler).toBeDefined();
  });

  it('an empty line is filled from xStart to xEnd', () => {
    const [line] = place(broken([text('  ')], 100), 100);
    expect(line?.filler).toEqual({ fromMm: X_START, toMm: X_START + 100, kind: 'DASHES' });
  });
});

describe('fill options', () => {
  it('rejects a negative or non-finite fillerMinMm', () => {
    const result = broken([text('a')], 100);
    for (const fillerMinMm of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => place(result, 100, { fillerMinMm })).toThrow(RangeError);
    }
  });
});

describe('CENTER (E03-T07, spec 06 §6.7, DR-041)', () => {
  const title = 'COMPRAVENTA';
  const usable = 160;

  it('S25: CENTER with fill → two symmetric fillers (difference ≤ 1e-4 mm)', () => {
    const [line] = place(broken([text(title, { bold: true })], usable), usable, {
      align: 'CENTER',
    });
    const leading = line?.leadingFiller;
    const trailing = line?.filler;
    expect(leading?.kind).toBe('DASHES');
    expect(trailing?.kind).toBe('DASHES');
    expect(leading?.fromMm).toBe(X_START);
    expect(trailing?.toMm).toBe(X_START + usable);
    const leftLength = (leading?.toMm ?? 0) - (leading?.fromMm ?? 0);
    const rightLength = (trailing?.toMm ?? 0) - (trailing?.fromMm ?? 0);
    expect(Math.abs(leftLength - rightLength)).toBeLessThanOrEqual(1e-4);
    // The separation from the text is one space on both sides.
    const space = measurer.measure(' ', { fontId: 'liberation-serif-bold', sizePt: 12 });
    const first = line?.words[0];
    expect((first?.xMm ?? 0) - (leading?.toMm ?? 0)).toBeCloseTo(space, 3);
    expect((trailing?.fromMm ?? 0) - (line?.contentEndMm ?? 0)).toBeCloseTo(space, 3);
  });

  it('centers the words: same margin on both sides', () => {
    const [line] = place(broken([text('ESCRITURA PÚBLICA')], usable), usable, {
      align: 'CENTER',
      blankFill: 'NONE',
    });
    const left = (line?.words[0]?.xMm ?? 0) - X_START;
    const right = X_START + usable - (line?.contentEndMm ?? 0);
    expect(Math.abs(left - right)).toBeLessThanOrEqual(2e-4);
    expect(line).not.toHaveProperty('filler');
    expect(line).not.toHaveProperty('leadingFiller');
    expect(line?.justified).toBe(false);
  });

  it('no fillers when each side would be shorter than fillerMinMm', () => {
    const width = round4(measurer.measure(title, serif12));
    const tight = width + 4; // 2 mm each side, minus the space
    const [line] = place(broken([text(title)], tight), tight, { align: 'CENTER' });
    expect(line).not.toHaveProperty('filler');
    expect(line).not.toHaveProperty('leadingFiller');
  });
});

describe('fill: properties (500 runs)', () => {
  const wordArb = fc.string({
    unit: fc.constantFrom('a', 'm', 'W', 'i', 'Ñ', 'é', '.'),
    minLength: 1,
    maxLength: 12,
  });
  const runArb = fc
    .tuple(fc.array(wordArb, { minLength: 1, maxLength: 8 }), fc.boolean())
    .map(([words, bold]): Run => ({ kind: 'text', text: `${words.join(' ')} `, bold }));

  it('fillers start after the text, end at xEnd, reach the minimum; CENTER is symmetric', () => {
    fc.assert(
      fc.property(
        fc.array(runArb, { minLength: 1, maxLength: 6 }),
        fc.constantFrom<TypographyFamily>('MONO', 'SERIF', 'SANS'),
        fc.integer({ min: 40, max: 170 }),
        fc.constantFrom<'JUSTIFY' | 'LEFT' | 'CENTER'>('JUSTIFY', 'LEFT', 'CENTER'),
        fc.constantFrom<'DASHES' | 'LINE'>('DASHES', 'LINE'),
        fc.integer({ min: 1, max: 10 }),
        (runs, family, usable, align, blankFill, fillerMinMm) => {
          const result = broken(runs, usable, family);
          for (const line of place(result, usable, { align, blankFill, fillerMinMm })) {
            const { filler, leadingFiller } = line;
            if (line.justified) expect(filler).toBeUndefined();
            if (filler !== undefined) {
              expect(filler.kind).toBe(blankFill);
              expect(filler.toMm).toBe(X_START + usable);
              expect(filler.fromMm).toBeGreaterThanOrEqual(line.contentEndMm);
              expect(filler.toMm - filler.fromMm).toBeGreaterThanOrEqual(fillerMinMm - 1e-9);
            }
            if (leadingFiller !== undefined) {
              expect(filler).toBeDefined();
              expect(leadingFiller.fromMm).toBe(X_START);
              expect(leadingFiller.toMm).toBeLessThanOrEqual(line.words[0]?.xMm ?? 0);
              const left = leadingFiller.toMm - leadingFiller.fromMm;
              const right = (filler?.toMm ?? 0) - (filler?.fromMm ?? 0);
              expect(Math.abs(left - right)).toBeLessThanOrEqual(1e-4);
            }
          }
        },
      ),
      { numRuns: 500, seed: inject('fcSeed') },
    );
  });
});

describe('fillerMinMm boundary with decimals (layout-qa A1)', () => {
  it('a filler exactly as long as the minimum written with 4 decimals is drawn', () => {
    const usable = 160;
    const result = broken([text('notario')], usable);
    const [free] = place(result, usable, { fillerMinMm: 0 });
    const length =
      Math.round(((free?.filler?.toMm ?? 0) - (free?.filler?.fromMm ?? 0)) * 1e4) / 1e4;
    const [exact] = place(result, usable, { fillerMinMm: length });
    expect(exact?.filler).toBeDefined();
    const [centered] = place(result, usable, { align: 'CENTER', fillerMinMm: 0 });
    const side =
      Math.round(((centered?.filler?.toMm ?? 0) - (centered?.filler?.fromMm ?? 0)) * 1e4) / 1e4;
    const [centeredExact] = place(result, usable, { align: 'CENTER', fillerMinMm: side });
    expect(centeredExact?.leadingFiller).toBeDefined();
  });
});
