import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadFontBytes } from '@psv/fonts/node';
import {
  createFontRegistry,
  createLayoutEngine,
  type LayoutResult,
  type SheetGeometry,
} from '@psv/layout-engine';
import { FONT_IDS } from '@psv/fonts';
import { PDFDict, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  CALIBRATION_INSTRUCTIONS,
  calibrationPoints,
  planCalibration,
  planTest,
  renderCalibration,
  renderTest,
  TEST_MARK,
  type DrawOp,
  type LineOp,
} from './index.js';

const SHEET: SheetGeometry = {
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
};

// A valid 1 × 1 PNG.
const PNG = new Uint8Array(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  ),
);

const registry = createFontRegistry();
for (const id of FONT_IDS) registry.register(id, loadFontBytes(id));
const engine = createLayoutEngine(registry);

const layoutInput: Parameters<typeof engine.layout>[0] = {
  doc: { paragraphs: [{ runs: [{ kind: 'text', text: 'Doy fe de lo expuesto.' }] }] },
  sheet: SHEET,
  typography: {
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
  },
  start: { folio: 1, side: 'FRENTE', line: 1 },
  book: { firstFolio: 1, lastFolio: 25, voidFolios: [] },
};
const layout: LayoutResult = engine.layout(layoutInput);

const testInput = {
  layout,
  sheet: SHEET,
  fonts: loadFontBytes,
  typography: { family: 'SERIF', sizePt: 12 },
} as const;

const lines = (ops: readonly DrawOp[]): LineOp[] =>
  ops.filter((op): op is LineOp => op.kind === 'line');
const isVertical = (op: LineOp) => op.x1Mm === op.x2Mm;
const isHorizontal = (op: LineOp) => op.y1Mm === op.y2Mm;

const hasPdftotext = () => spawnSync('pdftotext', ['-v'], { stdio: 'ignore' }).error === undefined;

function extractText(bytes: Uint8Array): string {
  const dir = mkdtempSync(join(tmpdir(), 'psv-pdf-'));
  try {
    const file = join(dir, 'out.pdf');
    writeFileSync(file, bytes);
    return execFileSync('pdftotext', ['-raw', '-enc', 'UTF-8', file, '-'], { encoding: 'utf8' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('calibration sheet (E04-T04, FR-PRN-02)', () => {
  const plan = planCalibration({ sheet: SHEET, fonts: loadFontBytes });

  it('calibrationPoints gives P1 and P2, the crosses the notary measures', () => {
    const { p1, p2 } = calibrationPoints(SHEET);
    expect(p1).toEqual({ xMm: 15, yMm: 15 });
    expect(p2).toEqual({ xMm: SHEET.widthMm - 15, yMm: SHEET.heightMm - 15 });
    const crossAt = (x: number, y: number) =>
      plan.pages[0]?.ops.some(
        (op) => op.kind === 'line' && op.x1Mm < x && op.x2Mm > x && op.y1Mm === y && op.y2Mm === y,
      );
    expect(crossAt(p1.xMm, p1.yMm)).toBe(true);
    expect(crossAt(p2.xMm, p2.yMm)).toBe(true);
  });

  it('one page per side, FRENTE then VUELTO', () => {
    expect(plan.pages.map((page) => page.side)).toEqual(['FRENTE', 'VUELTO']);
  });

  it('S9: prints the instruction "Imprimir al 100%, sin ajustar a página, sin márgenes adicionales"', () => {
    expect(CALIBRATION_INSTRUCTIONS[0]).toBe(
      'Imprimir al 100%, sin ajustar a página, sin márgenes adicionales',
    );
    for (const page of plan.pages) {
      expect(
        page.ops.some((op) => op.kind === 'text' && op.text === CALIBRATION_INSTRUCTIONS[0]),
      ).toBe(true);
    }
  });

  it.skipIf(!hasPdftotext())('S9: the instruction is in the PDF text (pdftotext)', async () => {
    const text = extractText(await renderCalibration({ sheet: SHEET, fonts: loadFontBytes }));
    expect(text.replace(/\s+/gu, ' ')).toContain(
      'Imprimir al 100%, sin ajustar a página, sin márgenes adicionales',
    );
  });

  it('S10: four crosses whose centres are 15 mm from each edge', () => {
    for (const page of plan.pages) {
      const ops = lines(page.ops);
      for (const [x, y] of [
        [15, 15],
        [216 - 15, 15],
        [15, 330 - 15],
        [216 - 15, 330 - 15],
      ] as const) {
        const horizontal = ops.find(
          (op) =>
            isHorizontal(op) &&
            op.y1Mm === y &&
            (op.x1Mm + op.x2Mm) / 2 === x &&
            op.thicknessMm >= 0.2,
        );
        const vertical = ops.find(
          (op) =>
            isVertical(op) &&
            op.x1Mm === x &&
            (op.y1Mm + op.y2Mm) / 2 === y &&
            op.thicknessMm >= 0.2,
        );
        expect(horizontal, `horizontal arm at ${String(x)},${String(y)}`).toBeDefined();
        expect(vertical, `vertical arm at ${String(x)},${String(y)}`).toBeDefined();
      }
      const labels = page.ops.filter((op) => op.kind === 'text' && /^P[12]$/u.test(op.text));
      expect(labels.map((op) => (op.kind === 'text' ? op.text : ''))).toEqual(['P1', 'P2']);
    }
  });

  it('a 10 mm grid over the whole sheet', () => {
    const ops = lines(plan.pages[0]?.ops ?? []).filter(
      (op) => op.thicknessMm < 0.2 && op.gray !== undefined,
    );
    const xs = ops
      .filter((op) => isVertical(op) && op.y1Mm === 0 && op.y2Mm === 330)
      .map((op) => op.x1Mm);
    const ys = ops
      .filter((op) => isHorizontal(op) && op.x1Mm === 0 && op.x2Mm === 216)
      .map((op) => op.y1Mm);
    expect(xs).toEqual(Array.from({ length: 21 }, (_, i) => (i + 1) * 10));
    expect(ys).toEqual(Array.from({ length: 32 }, (_, i) => (i + 1) * 10));
  });

  it('the lines of the profile on each side, between its margins', () => {
    for (const page of plan.pages) {
      const side = SHEET.sides[page.side];
      const baselines = lines(page.ops).filter(
        (op) =>
          isHorizontal(op) && op.x1Mm === side.marginLeftMm && op.x2Mm === 216 - side.marginRightMm,
      );
      expect(baselines.map((op) => op.y1Mm)).toEqual(
        Array.from({ length: 24 }, (_, i) => Math.round((40 + i * 10.5) * 1e4) / 1e4),
      );
    }
  });

  it('a millimetre ruler along the top edge (long tick and number every 10 mm)', () => {
    const ops = plan.pages[0]?.ops ?? [];
    const ticks = lines(ops).filter((op) => isVertical(op) && op.y1Mm === 0 && op.y2Mm < 10);
    expect(ticks).toHaveLength(217);
    const long = ticks.filter((op) => op.y2Mm === Math.max(...ticks.map((tick) => tick.y2Mm)));
    expect(long.map((op) => op.x1Mm)).toEqual(Array.from({ length: 22 }, (_, i) => i * 10));
    expect(ops.some((op) => op.kind === 'text' && op.text === '100')).toBe(true);
  });

  it('only the requested sides; a printer profile adds the page matrix', async () => {
    const vuelto = planCalibration({ sheet: SHEET, fonts: loadFontBytes, sides: ['VUELTO'] });
    expect(vuelto.pages.map((page) => page.side)).toEqual(['VUELTO']);
    const pdf = await PDFDocument.load(
      await renderCalibration({
        sheet: SHEET,
        fonts: loadFontBytes,
        printer: {
          FRENTE: { dxMm: 1, dyMm: 0, scaleX: 1, scaleY: 1 },
          VUELTO: { dxMm: 0, dyMm: 0, scaleX: 1, scaleY: 1 },
        },
      }),
    );
    expect(pdf.getPageCount()).toBe(2);
  });
});

describe('test sheet on plain paper (E04-T04, FR-PRT-02)', () => {
  it('S11: draws the background image first and the diagonal mark last', () => {
    const [page] = planTest({ ...testInput, background: { FRENTE: PNG } }).pages;
    const first = page?.ops[0];
    expect(first).toMatchObject({ kind: 'image', xMm: 0, yMm: 0, widthMm: 216, heightMm: 330 });
    const mark = page?.ops.at(-1);
    expect(mark?.kind === 'text' ? mark.text : '').toBe(TEST_MARK);
    expect(TEST_MARK).toBe('PRUEBA – NO ES PROTOCOLO');
    if (mark?.kind !== 'text') throw new Error('no mark');
    expect(mark.rotateDeg).toBeCloseTo((Math.atan2(330, 216) * 180) / Math.PI, 9);
    // The mark is centred on the sheet: middle of its baseline within 3 mm of the centre.
    const width = engine.measure(TEST_MARK, { fontId: mark.fontId, sizePt: mark.sizePt });
    const angle = (mark.rotateDeg ?? 0) * (Math.PI / 180);
    const midX = mark.xMm + (width / 2) * Math.cos(angle);
    const midY = mark.yMm - (width / 2) * Math.sin(angle);
    expect(Math.abs(midX - 108)).toBeLessThan(3);
    expect(Math.abs(midY - 165)).toBeLessThan(3);
    // The text of the instrument is still there, between the two.
    expect(page?.ops.some((op) => op.kind === 'text' && op.text === 'Doy')).toBe(true);
  });

  it('S11: the PDF embeds the background image; without one, only the mark is added', async () => {
    const countImages = async (bytes: Uint8Array) => {
      const pdf = await PDFDocument.load(bytes);
      return pdf.context.enumerateIndirectObjects().filter(([, object]) => {
        const dict =
          object instanceof PDFRawStream ? object.dict : object instanceof PDFDict ? object : null;
        return dict?.get(PDFName.of('Subtype'))?.toString() === '/Image';
      }).length;
    };
    expect(
      await countImages(await renderTest({ ...testInput, background: { FRENTE: PNG } })),
    ).toBeGreaterThan(0);
    expect(await countImages(await renderTest(testInput))).toBe(0);
    const [page] = planTest(testInput).pages;
    expect(page?.ops.some((op) => op.kind === 'image')).toBe(false);
    expect(page?.ops.at(-1)).toMatchObject({ kind: 'text', text: TEST_MARK });
  });

  it.skipIf(!hasPdftotext())('S11: the mark is in the PDF text (pdftotext)', async () => {
    const text = extractText(await renderTest(testInput));
    // Poppler (CI) extracts the rotated mark glyph by glyph with spaces in between
    // ("P R U E B A – N O …") while Xpdf keeps the words; compare without whitespace.
    const squash = (value: string) => value.replace(/\s+/gu, '');
    expect(squash(text)).toContain(squash('PRUEBA – NO ES PROTOCOLO'));
  });

  it('rejects a background that is neither PNG nor JPEG', () => {
    expect(() =>
      planTest({ ...testInput, background: { FRENTE: new Uint8Array([1, 2, 3, 4]) } }),
    ).toThrow(RangeError);
  });

  it('renders the same bytes twice', async () => {
    const input = { ...testInput, background: { FRENTE: PNG } };
    expect(await renderTest(input)).toEqual(await renderTest(input));
  });

  it('S12: the bytes depend on the background content, not on whether buffers are shared', async () => {
    const twoSides = engine.layout({
      ...layoutInput,
      doc: {
        paragraphs: [{ runs: [{ kind: 'text', text: 'Doy fe de lo expuesto. '.repeat(160) }] }],
      },
    });
    expect(new Set(twoSides.sidesUsed.map(({ side }) => side))).toEqual(
      new Set(['FRENTE', 'VUELTO']),
    );
    const shared = await renderTest({
      ...testInput,
      layout: twoSides,
      background: { FRENTE: PNG, VUELTO: PNG },
    });
    const copied = await renderTest({
      ...testInput,
      layout: twoSides,
      background: { FRENTE: PNG, VUELTO: PNG.slice() },
    });
    expect(copied).toEqual(shared);
  });
});

describe('reproducible fingerprint in Node (E04-T05)', () => {
  const sha256 = async (bytes: Uint8Array) => {
    const { createHash } = await import('node:crypto');
    return createHash('sha256').update(bytes).digest('hex');
  };

  it('S12: two renders of the same input give the same sha256 (protocol, test, calibration)', async () => {
    const renders = [
      () => renderTest({ ...testInput, background: { FRENTE: PNG } }),
      () => renderCalibration({ sheet: SHEET, fonts: loadFontBytes }),
    ];
    for (const render of renders)
      expect(await sha256(await render())).toBe(await sha256(await render()));
  });
});
