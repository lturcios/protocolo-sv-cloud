import { loadFontBytes } from '@psv/fonts/node';
import type { LayoutResult } from '@psv/layout-engine';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  LETTER,
  mmToPt,
  pdfPoint,
  ptToMm,
  RENDERER_VERSION,
  renderCalibration,
  renderDocument,
  renderPatch,
  renderProtocol,
  renderTest,
} from './index.js';

const SHEET = { widthMm: 216, heightMm: 330 };
const GEOMETRY = {
  ...SHEET,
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
const FONTS = { fonts: loadFontBytes, typography: { family: 'SERIF', sizePt: 12 } } as const;

/** A LayoutResult with no lines (enough for the page structure of E04-T01). */
const emptyLayout = (sidesUsed: LayoutResult['sidesUsed'] = []): LayoutResult => ({
  engineVersion: '1.0.0',
  inputHash: '0'.repeat(64),
  lines: [],
  end: null,
  next: { folio: 1, side: 'FRENTE', line: 1 },
  sidesUsed,
  warnings: [],
  outputHash: '1'.repeat(64),
});

const mediaBoxes = async (bytes: Uint8Array) => {
  const pdf = await PDFDocument.load(bytes);
  return pdf.getPages().map((page) => page.getMediaBox());
};

describe('millimetres and points (E04-T01)', () => {
  it('S1: mmToPt(25.4) = 72', () => {
    expect(mmToPt(25.4)).toBe(72);
  });

  it('ptToMm is the inverse of mmToPt', () => {
    expect(ptToMm(72)).toBe(25.4);
    for (const mm of [0, 1, 15, 216, 330, 0.1234]) expect(ptToMm(mmToPt(mm))).toBeCloseTo(mm, 12);
  });

  it('pdfPoint turns top-left millimetres into bottom-left points', () => {
    expect(pdfPoint(0, 0, 330)).toEqual({ x: 0, y: mmToPt(330) });
    expect(pdfPoint(25.4, 330, 330)).toEqual({ x: 72, y: 0 });
    const point = pdfPoint(35, 30, 330);
    expect(point.x).toBeCloseTo(mmToPt(35), 10);
    expect(point.y).toBeCloseTo(mmToPt(300), 10);
  });
});

describe('page size (E04-T01, ADR-0002)', () => {
  it('S2: an empty 216 × 330 mm PDF has MediaBox [0 0 612.28 935.43] (±0.01)', async () => {
    const [box] = await mediaBoxes(
      await renderProtocol({ layout: emptyLayout(), sheet: SHEET, ...FONTS }),
    );
    expect(box?.x).toBe(0);
    expect(box?.y).toBe(0);
    expect(Math.abs((box?.width ?? 0) - 612.28)).toBeLessThanOrEqual(0.01);
    expect(Math.abs((box?.height ?? 0) - 935.43)).toBeLessThanOrEqual(0.01);
  });

  it('renderProtocol and renderTest give one sheet-sized page per side used', async () => {
    const layout = emptyLayout([
      { folio: 2, side: 'VUELTO' },
      { folio: 3, side: 'FRENTE' },
    ]);
    for (const render of [renderProtocol, renderTest]) {
      const boxes = await mediaBoxes(await render({ layout, sheet: SHEET, ...FONTS }));
      expect(boxes).toHaveLength(2);
      for (const box of boxes) {
        expect(box.width).toBeCloseTo(mmToPt(216), 6);
        expect(box.height).toBeCloseTo(mmToPt(330), 6);
      }
    }
  });

  it('renderCalibration gives one sheet-sized page per side', async () => {
    const boxes = await mediaBoxes(
      await renderCalibration({ sheet: GEOMETRY, fonts: loadFontBytes }),
    );
    expect(boxes).toHaveLength(2);
    expect(boxes[0]?.height).toBeCloseTo(mmToPt(330), 6);
  });

  it('renderDocument gives a letter page (215.9 × 279.4 mm)', async () => {
    expect(LETTER).toEqual({ widthMm: 215.9, heightMm: 279.4 });
    const [box] = await mediaBoxes(await renderDocument({ fonts: loadFontBytes }));
    expect(box?.width).toBeCloseTo(612, 6);
    expect(box?.height).toBeCloseTo(792, 6);
  });

  it('renderPatch: an empty patch is one blank sheet page; items arrive in E09', async () => {
    const boxes = await mediaBoxes(await renderPatch({ sheet: SHEET, items: [] }));
    expect(boxes).toHaveLength(1);
    expect(boxes[0]?.height).toBeCloseTo(mmToPt(330), 6);
    await expect(renderPatch({ sheet: SHEET, items: [{}] })).rejects.toThrow(/E09/);
  });

  it('rejects a sheet size that is not positive', async () => {
    await expect(
      renderCalibration({ sheet: { ...GEOMETRY, widthMm: 0 }, fonts: loadFontBytes }),
    ).rejects.toThrow(RangeError);
    await expect(
      renderCalibration({ sheet: { ...GEOMETRY, heightMm: Number.NaN }, fonts: loadFontBytes }),
    ).rejects.toThrow(RangeError);
  });
});

describe('fixed metadata (ADR-0002, reproducibility)', () => {
  it('sets producer, creator and fixed dates, and renders the same bytes twice', async () => {
    const input = { layout: emptyLayout([{ folio: 1, side: 'FRENTE' }]), sheet: SHEET, ...FONTS };
    const first = await renderProtocol(input);
    const pdf = await PDFDocument.load(first, { updateMetadata: false });
    expect(pdf.getProducer()).toBe('Protocolo SV Cloud');
    expect(pdf.getCreator()).toBe(`psv-pdf-renderer ${RENDERER_VERSION}`);
    expect(pdf.getCreationDate()?.getTime()).toBe(0);
    expect(pdf.getModificationDate()?.getTime()).toBe(0);
    expect(await renderProtocol(input)).toEqual(first);
  });
});
