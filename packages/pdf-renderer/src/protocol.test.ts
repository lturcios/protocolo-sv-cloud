import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ResolvedDoc, Run } from '@psv/domain';
import { FONT_IDS } from '@psv/fonts';
import { loadFontBytes } from '@psv/fonts/node';
import {
  createFontRegistry,
  createLayoutEngine,
  type LayoutInput,
  type LayoutResult,
  type Typography,
} from '@psv/layout-engine';
import fc from 'fast-check';
import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { describe, expect, inject, it } from 'vitest';
import {
  embedPdfFont,
  pdfPoint,
  planProtocol,
  renderProtocol,
  type DrawOp,
  type ProtocolInput,
} from './index.js';

const registry = createFontRegistry();
for (const id of FONT_IDS) registry.register(id, loadFontBytes(id));
const engine = createLayoutEngine(registry);

const SHEET = {
  widthMm: 216,
  heightMm: 330,
  sides: {
    FRENTE: {
      lineCount: 24,
      firstBaselineMm: 40,
      linePitchMm: 10.5,
      marginLeftMm: 30,
      marginRightMm: 15,
    },
    VUELTO: {
      lineCount: 24,
      firstBaselineMm: 40,
      linePitchMm: 10.5,
      marginLeftMm: 15,
      marginRightMm: 30,
    },
  },
} as const;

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

function layoutOf(doc: ResolvedDoc, overrides: Partial<LayoutInput> = {}): LayoutResult {
  return engine.layout({
    doc,
    sheet: SHEET,
    typography: TYPOGRAPHY,
    start: { folio: 1, side: 'FRENTE', line: 1 },
    book: { firstFolio: 1, lastFolio: 25, voidFolios: [] },
    ...overrides,
  });
}

const inputOf = (layout: LayoutResult, typography: Partial<Typography> = {}): ProtocolInput => ({
  layout,
  sheet: SHEET,
  fonts: loadFontBytes,
  typography: { family: typography.family ?? 'SERIF', sizePt: typography.sizePt ?? 12 },
});

const LONG =
  'En la ciudad de San Miguel, a las diez horas del día quince de marzo de dos mil veintiséis, ' +
  'ante mí, notario de este domicilio, comparecen los señores que adelante se nombran.';

/** pdftotext exists (Xpdf answers -v with exit code 99, so only "not found" counts as absent). */
function hasPdftotext(): boolean {
  const result = spawnSync('pdftotext', ['-v'], { stdio: 'ignore' });
  return result.error === undefined;
}

describe('protocol lines (E04-T02)', () => {
  it.skipIf(!hasPdftotext())(
    'S4: the text extracted with pdftotext has the words in order',
    async () => {
      const layout = layoutOf({
        paragraphs: [{ runs: [text('Juan', { bold: true }), text(`ito Pérez. ${LONG}`)] }],
      });
      const bytes = await renderProtocol(inputOf(layout));
      const dir = mkdtempSync(join(tmpdir(), 'psv-pdf-'));
      try {
        const file = join(dir, 'protocol.pdf');
        writeFileSync(file, bytes);
        const extracted = execFileSync('pdftotext', ['-raw', '-enc', 'UTF-8', file, '-'], {
          encoding: 'utf8',
        });
        const words = extracted.split(/\s+/u).filter((word) => word !== '' && !/^-+$/u.test(word));
        const expected = layout.lines.flatMap((line) => line.words.map((word) => word.text));
        expect(words).toEqual(expected);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  );

  it('the plan draws every word (each segment of mixed words) at its coordinates, in order', () => {
    const layout = layoutOf({
      paragraphs: [{ runs: [text('Juan', { bold: true }), text(`ito ${LONG}`)] }],
    });
    const [page] = planProtocol(inputOf(layout)).pages;
    const texts = page?.ops.filter((op) => op.kind === 'text' && !/^-+$/u.test(op.text)) ?? [];
    const expected = layout.lines.flatMap((line) =>
      line.words.flatMap((word) =>
        (word.segments ?? [{ text: word.text, xMm: word.xMm, style: word.style }]).map(
          (segment) => ({
            kind: 'text',
            text: segment.text,
            fontId: segment.style.fontId,
            sizePt: 12,
            xMm: segment.xMm,
            yMm: line.yMm,
          }),
        ),
      ),
    );
    expect(texts).toEqual(expected);
    expect(texts[0]).toMatchObject({ text: 'Juan', fontId: 'liberation-serif-bold' });
    expect(texts[1]).toMatchObject({ text: 'ito', fontId: 'liberation-serif' });
  });

  it('S5: a DASHES filler holds only whole dashes, right-aligned, never past toMm', () => {
    const layout = layoutOf({ paragraphs: [{ runs: [text('Doy fe.')] }] });
    const filler = layout.lines[0]?.filler;
    expect(filler?.kind).toBe('DASHES');
    const ops = planProtocol(inputOf(layout)).pages[0]?.ops ?? [];
    const dashes = ops.find((op) => op.kind === 'text' && /^-+$/u.test(op.text));
    const dash = engine.measure('-', { fontId: 'liberation-serif', sizePt: 12 });
    if (dashes?.kind !== 'text' || filler === undefined) throw new Error('no dashes drawn');
    const n = dashes.text.length;
    expect(dashes.text).toBe('-'.repeat(n));
    expect(n).toBe(Math.floor((filler.toMm - filler.fromMm) / dash));
    expect(dashes.xMm).toBeGreaterThanOrEqual(filler.fromMm);
    expect(dashes.xMm + n * dash).toBeLessThanOrEqual(filler.toMm + 1e-9);
    expect(dashes.xMm + n * dash).toBeCloseTo(filler.toMm, 9);
  });

  it('S6: embeds only the fonts used (regular and bold here, no italic, no other family)', async () => {
    const layout = layoutOf({
      paragraphs: [
        { runs: [text('Comparece '), text('JUAN PÉREZ', { bold: true }), text(' hoy.')] },
      ],
    });
    const pdf = await PDFDocument.load(await renderProtocol(inputOf(layout)));
    const fonts = pdf.context
      .enumerateIndirectObjects()
      .map(([, object]) => object)
      .filter((object): object is PDFDict => object instanceof PDFDict)
      .filter((dict) => dict.get(PDFName.of('Subtype'))?.toString() === '/Type0')
      .map((dict) => dict.get(PDFName.of('BaseFont'))?.toString())
      .sort();
    expect(fonts).toEqual(['/LiberationSerif-Bold', '/LiberationSerif-Regular']);
  });

  it('draws underline below the baseline and LINE fill above it', () => {
    const layout = layoutOf(
      { paragraphs: [{ runs: [text('subrayado', { underline: true }), text(' fin')] }] },
      { typography: { ...TYPOGRAPHY, blankFill: 'LINE' } },
    );
    const line = layout.lines[0];
    const word = line?.words[0];
    const ops = planProtocol(inputOf(layout)).pages[0]?.ops ?? [];
    const sizeMm = 12 * (25.4 / 72);
    const lines = ops.filter((op) => op.kind === 'line');
    expect(lines[0]).toEqual({
      kind: 'line',
      x1Mm: word?.xMm,
      y1Mm: (line?.yMm ?? 0) + 0.12 * sizeMm,
      x2Mm: (word?.xMm ?? 0) + (word?.widthMm ?? 0),
      y2Mm: (line?.yMm ?? 0) + 0.12 * sizeMm,
      thicknessMm: 0.06 * sizeMm,
    });
    expect(lines[1]).toEqual({
      kind: 'line',
      x1Mm: line?.filler?.fromMm,
      y1Mm: (line?.yMm ?? 0) - 0.25 * sizeMm,
      x2Mm: line?.filler?.toMm,
      y2Mm: (line?.yMm ?? 0) - 0.25 * sizeMm,
      thicknessMm: 0.06 * sizeMm,
    });
  });

  it('a centered title draws both fillers', () => {
    const layout = layoutOf({ paragraphs: [{ align: 'CENTER', runs: [text('COMPRAVENTA')] }] });
    const ops = planProtocol(inputOf(layout)).pages[0]?.ops ?? [];
    const dashes = ops.filter((op) => op.kind === 'text' && /^-+$/u.test(op.text));
    expect(dashes).toHaveLength(2);
  });

  it('draws a character without glyph as "?", as the engine measured it', () => {
    const han = String.fromCodePoint(0x4e00);
    const layout = layoutOf({ paragraphs: [{ runs: [text(`signo ${han} final`)] }] });
    const ops = planProtocol(inputOf(layout)).pages[0]?.ops ?? [];
    expect(ops.some((op) => op.kind === 'text' && op.text === '?')).toBe(true);
    expect(ops.some((op) => op.kind === 'text' && op.text.includes(han))).toBe(false);
  });

  it('one page per real side used, lines on their own side; virtual lines are not drawn', () => {
    const layout = layoutOf(
      { paragraphs: [{ runs: [text(`${LONG} ${LONG}`)] }] },
      {
        start: { folio: 25, side: 'VUELTO', line: 23 },
        book: { firstFolio: 1, lastFolio: 25, voidFolios: [] },
      },
    );
    expect(layout.lines.some((line) => line.virtual === true)).toBe(true);
    const plan = planProtocol(inputOf(layout));
    expect(plan.pages.map(({ folio, side }) => [folio, side])).toEqual([[25, 'VUELTO']]);
    const realLines = layout.lines.filter((line) => line.virtual !== true);
    const ys = new Set(plan.pages[0]?.ops.map((op) => (op.kind === 'line' ? op.y1Mm : op.yMm)));
    for (const line of realLines) expect(ys.has(line.yMm)).toBe(true);
  });

  it('renders the same bytes twice (fixed font names)', async () => {
    const input = inputOf(layoutOf({ paragraphs: [{ runs: [text(LONG)] }] }));
    expect(await renderProtocol(input)).toEqual(await renderProtocol(input));
  });
});

describe('glyph encoding without substitutions (E04-T02)', () => {
  it('a word encodes to the same glyphs as its characters one by one (300 runs)', async () => {
    const pdf = await PDFDocument.create();
    const font = await embedPdfFont(pdf, 'liberation-serif', loadFontBytes('liberation-serif'));
    const encode = (value: string) => font.encodeText(value).toString().slice(1, -1);
    const mark = String.fromCharCode(0x301);
    const unit = fc.constantFrom(
      'f',
      'i',
      'l',
      'ff',
      'fi',
      'fl',
      'ffi',
      'ffl',
      'T',
      'A',
      'V',
      'e' + mark,
      'ñ',
      'Á',
      '.',
      ',',
    );
    fc.assert(
      fc.property(fc.array(unit, { minLength: 1, maxLength: 10 }), (parts) => {
        const value = parts.join('');
        expect(encode(value)).toBe([...value].map(encode).join(''));
      }),
      { numRuns: 300, seed: inject('fcSeed') },
    );
  });
});

describe('width parity with the engine (pantalla = papel)', () => {
  it('pdf-lib measures every word exactly as the layout engine (300 runs, 3 families)', async () => {
    const pdf = await PDFDocument.create();
    const ids = ['liberation-mono', 'liberation-serif-bold', 'liberation-sans-italic'] as const;
    const fonts = await Promise.all(ids.map((id) => embedPdfFont(pdf, id, loadFontBytes(id))));
    const letters = fc.constantFrom(...'aeiouñáéíóúÁÉÑfilWMV.,;¿?¡!-—“”«»0123456789'.split(''));
    fc.assert(
      fc.property(
        fc.string({ unit: letters, minLength: 1, maxLength: 20 }),
        fc.nat(2),
        (word, k) => {
          const id = ids[k] ?? 'liberation-mono';
          const pdfWidthMm = ((fonts[k]?.widthOfTextAtSize(word, 12) ?? 0) * 25.4) / 72;
          expect(
            Math.abs(pdfWidthMm - engine.measure(word, { fontId: id, sizePt: 12 })),
          ).toBeLessThan(1e-9);
        },
      ),
      { numRuns: 300, seed: inject('fcSeed') },
    );
  });
});

describe('PDF coordinates match the plan in mm (pantalla = papel)', () => {
  /** Decoded content stream of the first page. */
  async function firstPageContent(bytes: Uint8Array): Promise<string> {
    const pdf = await PDFDocument.load(bytes);
    const contents = pdf.getPage(0).node.get(PDFName.of('Contents'));
    const refs = contents instanceof PDFArray ? contents.asArray() : [contents];
    return refs
      .map((ref) => (ref === undefined ? undefined : pdf.context.lookup(ref)))
      .filter((stream): stream is PDFRawStream => stream instanceof PDFRawStream)
      .map((stream) => new TextDecoder().decode(decodePDFRawStream(stream).decode()))
      .join('\n');
  }

  const numbers = (match: RegExpMatchArray) => match.slice(1).map(Number);

  it('every text origin and line end in the PDF is the plan position converted to points', async () => {
    const input = inputOf(
      layoutOf({
        paragraphs: [{ runs: [text(LONG)] }, { runs: [text('Testigo', { underline: true })] }],
      }),
    );
    const plan = planProtocol(input);
    const ops = plan.pages[0]?.ops ?? [];
    const content = await firstPageContent(await renderProtocol(input));

    const texts = ops.filter((op): op is Extract<DrawOp, { kind: 'text' }> => op.kind === 'text');
    const tms = [...content.matchAll(/\S+ \S+ \S+ \S+ (\S+) (\S+) Tm/gu)].map(numbers);
    expect(tms).toHaveLength(texts.length);
    texts.forEach((op, i) => {
      const expected = pdfPoint(op.xMm, op.yMm, SHEET.heightMm);
      expect(tms[i]?.[0], `x of "${op.text}"`).toBeCloseTo(expected.x, 6);
      expect(tms[i]?.[1], `y of "${op.text}"`).toBeCloseTo(expected.y, 6);
    });

    const lines = ops.filter((op): op is Extract<DrawOp, { kind: 'line' }> => op.kind === 'line');
    expect(lines.length).toBeGreaterThan(0);
    const segments = [...content.matchAll(/(\S+) (\S+) m\s+(\S+) (\S+) l/gu)].map(numbers);
    expect(segments).toHaveLength(lines.length);
    lines.forEach((op, i) => {
      const start = pdfPoint(op.x1Mm, op.y1Mm, SHEET.heightMm);
      const end = pdfPoint(op.x2Mm, op.y2Mm, SHEET.heightMm);
      [start.x, start.y, end.x, end.y].forEach((value, k) =>
        expect(segments[i]?.[k]).toBeCloseTo(value, 6),
      );
    });
  });
});
