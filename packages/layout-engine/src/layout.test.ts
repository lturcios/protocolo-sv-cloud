import { toPlainText, type ResolvedDoc, type Run } from '@psv/domain';
import { FONT_IDS } from '@psv/fonts';
import { loadFontBytes } from '@psv/fonts/node';
import fc from 'fast-check';
import { describe, expect, inject, it } from 'vitest';
import {
  canonicalJson,
  createFontRegistry,
  createLayoutEngine,
  ENGINE_VERSION,
  sha256Hex,
  type LayoutInput,
  type SheetGeometry,
  type Typography,
} from './index.js';
import { rebuildPlainText } from './test/rebuild.js';

function newEngine() {
  const registry = createFontRegistry();
  for (const id of FONT_IDS) registry.register(id, loadFontBytes(id));
  return createLayoutEngine(registry);
}
const engine = newEngine();

const SHEET: SheetGeometry = {
  widthMm: 216,
  heightMm: 330,
  sides: {
    FRENTE: {
      lineCount: 30,
      firstBaselineMm: 30,
      linePitchMm: 9.2,
      marginLeftMm: 35,
      marginRightMm: 20,
    },
    VUELTO: {
      lineCount: 30,
      firstBaselineMm: 30,
      linePitchMm: 9.2,
      marginLeftMm: 20,
      marginRightMm: 35,
    },
  },
};

const TYPOGRAPHY: Typography = {
  family: 'SERIF',
  sizePt: 12,
  align: 'JUSTIFY',
  blankFill: 'DASHES',
  fillerMinMm: 3,
  dashChar: '-',
  minWordGapRatio: 1,
  maxWordGapRatio: 3,
  hyphenation: 'FORCED_ONLY',
  paragraphMode: 'CONTINUOUS',
};

const text = (value: string, style: { bold?: boolean; underline?: boolean } = {}): Run => ({
  kind: 'text',
  text: value,
  ...style,
});
const docOf = (...paragraphs: Run[][]): ResolvedDoc => ({
  paragraphs: paragraphs.map((runs) => ({ runs })),
});

const input = (doc: ResolvedDoc, overrides: Partial<LayoutInput> = {}): LayoutInput => ({
  doc,
  sheet: SHEET,
  typography: TYPOGRAPHY,
  start: { folio: 1, side: 'FRENTE', line: 1 },
  book: { firstFolio: 1, lastFolio: 25, voidFolios: [] },
  ...overrides,
});

const LONG =
  'En la ciudad de San Miguel, a las diez horas del día quince de marzo de dos mil veintiséis, ' +
  'ante mí, notario de este domicilio, comparecen los señores que adelante se nombran, ' +
  'quienes me piden que haga constar en escritura pública el contrato siguiente.';

describe('layout (E03-T09, spec 06 §2)', () => {
  it('S30: an empty document → EMPTY_DOCUMENT, no lines, next = start', () => {
    const start = { folio: 3, side: 'VUELTO', line: 7 } as const;
    for (const doc of [{ paragraphs: [] }, docOf([]), docOf([text('   ')])]) {
      const result = engine.layout(input(doc, { start }));
      expect(result.lines).toEqual([]);
      expect(result.warnings).toEqual([{ code: 'EMPTY_DOCUMENT' }]);
      expect(result.next).toEqual(start);
      expect(result.end).toBeNull();
      expect(result.sidesUsed).toEqual([]);
    }
  });

  it('returns the complete result: version, hashes, positions, words, src and plainText', () => {
    const doc = docOf([text('COMPRAVENTA', { bold: true })], [text(LONG)]);
    const result = engine.layout(input(doc));
    expect(result.engineVersion).toBe(ENGINE_VERSION);
    expect(result.inputHash).toBe(sha256Hex(canonicalJson(input(doc))));
    expect(result.outputHash).toBe(
      sha256Hex(canonicalJson({ lines: result.lines, end: result.end, next: result.next })),
    );
    const plain = toPlainText(doc).text;
    const [title, ...body] = result.lines;
    expect(title).toMatchObject({
      seq: 0,
      folio: 1,
      side: 'FRENTE',
      lineNo: 1,
      yMm: 30,
      xStartMm: 35,
      xEndMm: 196,
      paragraphIndex: 0,
      isParagraphEnd: true,
      justified: false,
      plainText: 'COMPRAVENTA',
      src: { from: 0, to: 11 },
    });
    expect(title?.filler?.kind).toBe('DASHES');
    expect(body.length).toBeGreaterThan(1);
    body.forEach((line, i) => {
      expect(line.seq).toBe(i + 1);
      expect(line.lineNo).toBe(i + 2);
      expect(line.paragraphIndex).toBe(1);
      expect(line.plainText).toBe(line.words.map((word) => word.text).join(' '));
      expect(plain.slice(line.src.from, line.src.to)).toBe(line.plainText);
    });
    expect(body.slice(0, -1).every((line) => line.justified && !line.isParagraphEnd)).toBe(true);
    expect(body.at(-1)?.isParagraphEnd).toBe(true);
    expect(result.end).toEqual({ folio: 1, side: 'FRENTE', line: result.lines.length });
    expect(result.next).toEqual({ folio: 1, side: 'FRENTE', line: result.lines.length + 1 });
    expect(result.sidesUsed).toEqual([{ folio: 1, side: 'FRENTE' }]);
    expect(result.warnings).toEqual([]);
  });

  it('breaks each line with the width of its own side (FRENTE and VUELTO margins differ)', () => {
    const narrowVuelto: SheetGeometry = {
      ...SHEET,
      sides: {
        ...SHEET.sides,
        VUELTO: { ...SHEET.sides.VUELTO, marginLeftMm: 60, marginRightMm: 60 },
      },
    };
    const result = engine.layout(
      input(docOf([text(`${LONG} ${LONG}`)]), {
        sheet: narrowVuelto,
        start: { folio: 1, side: 'FRENTE', line: 29 },
      }),
    );
    const vuelto = result.lines.filter((line) => line.side === 'VUELTO');
    expect(vuelto.length).toBeGreaterThan(0);
    for (const line of result.lines) {
      const last = line.words.at(-1);
      expect((last?.xMm ?? 0) + (last?.widthMm ?? 0)).toBeLessThanOrEqual(line.xEndMm + 1e-3);
      expect(line.words[0]?.xMm).toBe(line.xStartMm);
    }
    expect(vuelto[0]).toMatchObject({ xStartMm: 60, xEndMm: 156 });
  });

  it('S31: reservedTail → INVADES_RESERVED_TAIL at the first line inside the reserved tail', () => {
    // Book of 2 folios × 2 sides × 3 lines = 12 lines; the last 4 (2F3, 2V1-2V3) are reserved.
    const small: SheetGeometry = {
      ...SHEET,
      sides: {
        FRENTE: { ...SHEET.sides.FRENTE, lineCount: 3 },
        VUELTO: { ...SHEET.sides.VUELTO, lineCount: 3 },
      },
    };
    const options = {
      sheet: small,
      book: { firstFolio: 1, lastFolio: 2, voidFolios: [] },
      reservedTail: 4,
    };
    const lines = (n: number) =>
      docOf(...Array.from({ length: n }, (_, i) => [text(`renglón ${String(i + 1)}`)]));
    expect(engine.layout(input(lines(8), options)).warnings).toEqual([]);
    const invading = engine.layout(input(lines(9), options));
    expect(invading.warnings).toEqual([
      { code: 'INVADES_RESERVED_TAIL', at: { folio: 2, side: 'FRENTE', line: 3 } },
    ]);
    // Without reservedTail there is no warning.
    expect(engine.layout(input(lines(9), { ...options, reservedTail: 0 })).warnings).toEqual([]);
  });

  it('reports WORD_TOO_LONG and UNKNOWN_GLYPH with their position', () => {
    const han = String.fromCodePoint(0x4e00);
    const result = engine.layout(
      input(docOf([text(`inicio ${'x'.repeat(120)} fin ${han}`)]), {
        start: { folio: 4, side: 'VUELTO', line: 10 },
      }),
    );
    expect(result.warnings).toContainEqual({
      code: 'WORD_TOO_LONG',
      word: 'x'.repeat(120),
      at: { folio: 4, side: 'VUELTO', line: 11 },
    });
    const glyph = result.warnings.find((warning) => warning.code === 'UNKNOWN_GLYPH');
    expect(glyph).toMatchObject({ code: 'UNKNOWN_GLYPH', char: han });
  });

  it('marks lines past the book virtual and reports BOOK_OUT_OF_SHEETS', () => {
    const result = engine.layout(
      input(docOf([text('uno')], [text('dos')], [text('tres')]), {
        start: { folio: 25, side: 'VUELTO', line: 29 },
      }),
    );
    expect(
      result.lines.map((line) => [line.folio, line.side, line.lineNo, line.virtual === true]),
    ).toEqual([
      [25, 'VUELTO', 29, false],
      [25, 'VUELTO', 30, false],
      [26, 'FRENTE', 1, true],
    ]);
    expect(result.warnings).toContainEqual({ code: 'BOOK_OUT_OF_SHEETS', neededLines: 1 });
  });

  it('a paragraph with align CENTER is centered with symmetric fill', () => {
    const doc: ResolvedDoc = {
      paragraphs: [{ align: 'CENTER', runs: [text('ESCRITURA PÚBLICA')] }],
    };
    const [line] = engine.layout(input(doc)).lines;
    expect(line?.leadingFiller).toBeDefined();
    expect(line?.filler).toBeDefined();
    const left = (line?.leadingFiller?.toMm ?? 0) - (line?.leadingFiller?.fromMm ?? 0);
    const right = (line?.filler?.toMm ?? 0) - (line?.filler?.fromMm ?? 0);
    expect(Math.abs(left - right)).toBeLessThanOrEqual(1e-4);
  });

  it('typography LEFT and blankFill NONE are applied', () => {
    const result = engine.layout(
      input(docOf([text(LONG)]), {
        typography: { ...TYPOGRAPHY, align: 'LEFT', blankFill: 'NONE' },
      }),
    );
    expect(result.lines.every((line) => !line.justified && line.filler === undefined)).toBe(true);
  });

  it('S33: the same input gives the same outputHash twice, also with another engine instance', () => {
    const doc = docOf(
      [text('Juan', { bold: true }), text(`ito ${LONG}`)],
      [text('fin', { underline: true })],
    );
    const first = engine.layout(input(doc));
    const second = engine.layout(input(doc));
    const third = newEngine().layout(input(doc));
    expect(second.outputHash).toBe(first.outputHash);
    expect(third.outputHash).toBe(first.outputHash);
    expect(canonicalJson(third)).toBe(canonicalJson(first));
    const changed = engine.layout(input(docOf([text(`${LONG}.`)])));
    expect(changed.outputHash).not.toBe(first.outputHash);
    expect(changed.inputHash).not.toBe(first.inputHash);
  });

  it('measure gives the width in mm (spec 06 §2)', () => {
    expect(engine.measure('A', { fontId: 'liberation-mono', sizePt: 12 })).toBeCloseTo(
      (1229 / 2048) * 12 * (25.4 / 72),
      10,
    );
  });

  it.each([7.5, 16.5, 12.25, Number.NaN])(
    'rejects sizePt %d (8–16 pt in steps of 0.5, FR-LAY-07)',
    (sizePt) => {
      expect(() =>
        engine.layout(input(docOf([text('a')]), { typography: { ...TYPOGRAPHY, sizePt } })),
      ).toThrow(RangeError);
    },
  );

  it('paragraphMode NEW_LINE is not specified yet (OQ-027)', () => {
    expect(() =>
      engine.layout(
        input(docOf([text('a')]), { typography: { ...TYPOGRAPHY, paragraphMode: 'NEW_LINE' } }),
      ),
    ).toThrow(/OQ-027/);
  });

  it('rejects maxWordGapRatio that is not positive', () => {
    expect(() =>
      engine.layout(
        input(docOf([text('a')]), { typography: { ...TYPOGRAPHY, maxWordGapRatio: 0 } }),
      ),
    ).toThrow(RangeError);
  });

  it('rejects a negative reservedTail', () => {
    expect(() => engine.layout(input(docOf([text('a')]), { reservedTail: -1 }))).toThrow(
      RangeError,
    );
  });
});

describe('layout: properties', () => {
  const wordArb = fc.string({
    unit: fc.constantFrom('a', 'm', 'W', 'i', 'Ñ', 'é', '.', ',', '1'),
    minLength: 1,
    maxLength: 25,
  });
  const runArb: fc.Arbitrary<Run> = fc.oneof(
    { weight: 1, arbitrary: fc.constant<Run>({ kind: 'break' }) },
    {
      weight: 6,
      arbitrary: fc
        .tuple(fc.array(wordArb, { minLength: 1, maxLength: 12 }), fc.boolean(), fc.boolean())
        .map(([words, bold, underline]): Run => ({
          kind: 'text',
          text: `${words.join(' ')} `,
          bold,
          underline,
        })),
    },
  );
  const docArb = fc
    .array(fc.array(runArb, { maxLength: 5 }), { minLength: 1, maxLength: 4 })
    .map((paragraphs): ResolvedDoc => ({ paragraphs: paragraphs.map((runs) => ({ runs })) }));

  it('S32: text conservation (§7.1) and src ranges for 500 random documents', () => {
    fc.assert(
      fc.property(
        docArb,
        fc.constantFrom<Typography['family']>('MONO', 'SERIF', 'SANS'),
        fc.integer({ min: 16, max: 32 }).map((half) => half / 2),
        fc.constantFrom<Typography['align']>('JUSTIFY', 'LEFT'),
        (doc, family, sizePt, align) => {
          const plain = toPlainText(doc).text;
          const result = engine.layout(
            input(doc, { typography: { ...TYPOGRAPHY, family, sizePt, align } }),
          );
          if (plain === '') {
            expect(result.lines).toEqual([]);
            return;
          }
          expect(rebuildPlainText(result.lines, plain)).toBe(plain);
          result.lines.forEach((line, i) => {
            expect(line.seq).toBe(i);
            expect(line.src.from).toBeLessThanOrEqual(line.src.to);
            const previous = result.lines[i - 1];
            if (previous !== undefined)
              expect(line.src.from).toBeGreaterThanOrEqual(previous.src.to);
          });
        },
      ),
      { numRuns: 500, seed: inject('fcSeed') },
    );
    // 500 complete layouts with both hashes; speed itself is measured in E03-T12.
  }, 60_000);
});

describe('inputs with more than 4 decimals (layout-qa A4)', () => {
  it('the same inputHash always means the same output: geometry is used rounded to 4 decimals', () => {
    const doc = docOf([text(LONG)]);
    const exact = engine.layout(input(doc));
    const noisy: SheetGeometry = {
      ...SHEET,
      widthMm: 216.00004,
      sides: {
        FRENTE: { ...SHEET.sides.FRENTE, marginRightMm: 19.99996, linePitchMm: 9.20004 },
        VUELTO: {
          ...SHEET.sides.VUELTO,
          baselinesMm: Array.from({ length: 30 }, (_, i) => 30.00004 + i * 9.2),
        },
      },
    };
    const reference: SheetGeometry = {
      ...SHEET,
      sides: {
        FRENTE: SHEET.sides.FRENTE,
        VUELTO: {
          ...SHEET.sides.VUELTO,
          baselinesMm: Array.from({ length: 30 }, (_, i) => Math.round((30 + i * 9.2) * 1e4) / 1e4),
        },
      },
    };
    const a = engine.layout(
      input(doc, { sheet: noisy, typography: { ...TYPOGRAPHY, fillerMinMm: 3.00004 } }),
    );
    const b = engine.layout(input(doc, { sheet: reference }));
    expect(a.inputHash).toBe(b.inputHash);
    expect(a.outputHash).toBe(b.outputHash);
    expect(exact.lines[0]?.xEndMm).toBe(196);
  });
});
