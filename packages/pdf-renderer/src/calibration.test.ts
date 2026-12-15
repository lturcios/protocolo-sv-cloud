import { loadFontBytes } from '@psv/fonts/node';
import type { LayoutResult } from '@psv/layout-engine';
import fc from 'fast-check';
import { decodePDFRawStream, PDFArray, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { describe, expect, inject, it } from 'vitest';
import {
  applyOffsets,
  IDENTITY_OFFSETS,
  mmToPt,
  pageMatrix,
  pdfPoint,
  renderProtocol,
  solveCalibration,
  type PrinterOffsets,
} from './index.js';

const SHEET = { widthMm: 216, heightMm: 330 };
// Reference crosses 15 mm from the edges (FR-PRN-02): top-left P1 and bottom-right P2.
const P1 = { xMm: 15, yMm: 15 };
const P2 = { xMm: SHEET.widthMm - 15, yMm: SHEET.heightMm - 15 };

/**
 * A synthetic printer whose distortion is exactly undone by `truth`: it prints a requested
 * position x at (x − dx) / scale. Returns the deviation observed when printing WITHOUT any
 * correction (positive to the right and down).
 */
function observe(truth: PrinterOffsets, point: { xMm: number; yMm: number }) {
  const printedX = (point.xMm - truth.dxMm) / truth.scaleX;
  const printedY = (point.yMm - truth.dyMm) / truth.scaleY;
  return { dxMm: printedX - point.xMm, dyMm: printedY - point.yMm };
}

const offsetsArb: fc.Arbitrary<PrinterOffsets> = fc.record({
  dxMm: fc.double({ min: -10, max: 10, noNaN: true }),
  dyMm: fc.double({ min: -10, max: 10, noNaN: true }),
  scaleX: fc.double({ min: 0.95, max: 1.05, noNaN: true }),
  scaleY: fc.double({ min: 0.95, max: 1.05, noNaN: true }),
});

describe('solveCalibration (E04-T03, FR-PRN-03)', () => {
  it('S7: recovers dx, dy, scaleX, scaleY from two observed deviations (500 runs)', () => {
    fc.assert(
      fc.property(offsetsArb, (truth) => {
        const { offsets, warnings } = solveCalibration(
          P1,
          P2,
          observe(truth, P1),
          observe(truth, P2),
        );
        expect(Math.abs(offsets.dxMm - truth.dxMm)).toBeLessThanOrEqual(0.01);
        expect(Math.abs(offsets.dyMm - truth.dyMm)).toBeLessThanOrEqual(0.01);
        expect(Math.abs(offsets.scaleX - truth.scaleX)).toBeLessThanOrEqual(0.0001);
        expect(Math.abs(offsets.scaleY - truth.scaleY)).toBeLessThanOrEqual(0.0001);
        expect(warnings).toEqual([]);
      }),
      { numRuns: 500, seed: inject('fcSeed') },
    );
  });

  it('a known case: the corrected print lands where it was asked, anywhere on the sheet', () => {
    const truth = { dxMm: 1.3, dyMm: -2.4, scaleX: 1.012, scaleY: 0.987 };
    const { offsets, stepped } = solveCalibration(P1, P2, observe(truth, P1), observe(truth, P2));
    expect(stepped).toEqual(truth);
    for (const point of [P1, P2, { xMm: 108, yMm: 165 }, { xMm: 0, yMm: 330 }]) {
      const corrected = applyOffsets(point, offsets);
      const printed = {
        xMm: (corrected.xMm - truth.dxMm) / truth.scaleX,
        yMm: (corrected.yMm - truth.dyMm) / truth.scaleY,
      };
      expect(printed.xMm).toBeCloseTo(point.xMm, 9);
      expect(printed.yMm).toBeCloseTo(point.yMm, 9);
    }
  });

  it('the linear formula of the skill would miss by more than the tolerance (why it is exact)', () => {
    const truth = { dxMm: 0, dyMm: 0, scaleX: 1.05, scaleY: 1 };
    const o1 = observe(truth, P1);
    const o2 = observe(truth, P2);
    const linear = 1 - (o2.dxMm - o1.dxMm) / (P2.xMm - P1.xMm);
    expect(Math.abs(linear - truth.scaleX)).toBeGreaterThan(0.0001);
    expect(solveCalibration(P1, P2, o1, o2).offsets.scaleX).toBeCloseTo(1.05, 10);
  });

  it('S8: values out of range are limited and reported', () => {
    const truth = { dxMm: 14, dyMm: -12, scaleX: 1.08, scaleY: 0.9 };
    const { offsets, warnings } = solveCalibration(P1, P2, observe(truth, P1), observe(truth, P2));
    expect(offsets).toEqual({ dxMm: 10, dyMm: -10, scaleX: 1.05, scaleY: 0.95 });
    expect(warnings.map(({ field, limitedTo }) => [field, limitedTo])).toEqual([
      ['dxMm', 10],
      ['dyMm', -10],
      ['scaleX', 1.05],
      ['scaleY', 0.95],
    ]);
    for (const warning of warnings) expect(warning.code).toBe('OUT_OF_RANGE');
    expect(warnings[0]?.value).toBeCloseTo(14, 9);
  });

  it('stepped values follow FR-PRN-01 steps (0.1 mm and 0.001)', () => {
    const truth = { dxMm: 1.2345, dyMm: -0.06, scaleX: 1.00649, scaleY: 0.99951 };
    const { stepped } = solveCalibration(P1, P2, observe(truth, P1), observe(truth, P2));
    expect(stepped).toEqual({ dxMm: 1.2, dyMm: -0.1, scaleX: 1.006, scaleY: 1 });
  });

  it('rejects reference points that do not span both axes', () => {
    const zero = { dxMm: 0, dyMm: 0 };
    expect(() => solveCalibration(P1, { xMm: 15, yMm: 300 }, zero, zero)).toThrow(RangeError);
    expect(() => solveCalibration(P1, { xMm: 200, yMm: 15 }, zero, zero)).toThrow(RangeError);
  });
});

describe('printer profile on the page (E04-T03)', () => {
  it('pageMatrix maps a point of the plan to its corrected position (500 runs)', () => {
    fc.assert(
      fc.property(
        offsetsArb,
        fc.double({ min: 0, max: 216, noNaN: true }),
        fc.double({ min: 0, max: 330, noNaN: true }),
        (offsets, xMm, yMm) => {
          const [a, b, c, d, e, f] = pageMatrix(offsets, SHEET.heightMm);
          const p = pdfPoint(xMm, yMm, SHEET.heightMm);
          const mapped = { x: a * p.x + c * p.y + e, y: b * p.x + d * p.y + f };
          const target = applyOffsets({ xMm, yMm }, offsets);
          const expected = pdfPoint(target.xMm, target.yMm, SHEET.heightMm);
          expect(mapped.x).toBeCloseTo(expected.x, 9);
          expect(mapped.y).toBeCloseTo(expected.y, 9);
        },
      ),
      { numRuns: 500, seed: inject('fcSeed') },
    );
  });

  it('renderProtocol applies each side its own offsets as the page matrix', async () => {
    const layout: LayoutResult = {
      engineVersion: '1.0.0',
      inputHash: '0'.repeat(64),
      lines: [],
      end: null,
      next: { folio: 1, side: 'FRENTE', line: 1 },
      sidesUsed: [
        { folio: 1, side: 'FRENTE' },
        { folio: 1, side: 'VUELTO' },
      ],
      warnings: [],
      outputHash: '1'.repeat(64),
    };
    const printer = {
      FRENTE: { dxMm: 1.5, dyMm: -0.7, scaleX: 1.004, scaleY: 0.998 },
      VUELTO: { dxMm: -2, dyMm: 0.3, scaleX: 0.997, scaleY: 1.002 },
    };
    const bytes = await renderProtocol({
      layout,
      sheet: SHEET,
      fonts: loadFontBytes,
      typography: { family: 'SERIF', sizePt: 12 },
      printer,
    });
    const pdf = await PDFDocument.load(bytes);
    const matrices = pdf.getPages().map((page) => {
      const contents = page.node.get(PDFName.of('Contents'));
      const refs = contents instanceof PDFArray ? contents.asArray() : [contents];
      const text = refs
        .map((ref) => pdf.context.lookup(ref))
        .filter((stream): stream is PDFRawStream => stream instanceof PDFRawStream)
        .map((stream) => new TextDecoder().decode(decodePDFRawStream(stream).decode()))
        .join('\n');
      const match = /(\S+) (\S+) (\S+) (\S+) (\S+) (\S+) cm/u.exec(text);
      return match?.slice(1).map(Number);
    });
    for (const [i, side] of (['FRENTE', 'VUELTO'] as const).entries()) {
      const expected = pageMatrix(printer[side], SHEET.heightMm);
      matrices[i]?.forEach((value, k) => expect(value).toBeCloseTo(expected[k] ?? Number.NaN, 4));
      expect(matrices[i]).toHaveLength(6);
    }
  });

  it('identity offsets leave the page untouched (no matrix)', () => {
    expect(pageMatrix(IDENTITY_OFFSETS, 330)).toEqual([1, 0, 0, 1, 0, 0]);
    expect(applyOffsets({ xMm: 12.5, yMm: 40 }, IDENTITY_OFFSETS)).toEqual({ xMm: 12.5, yMm: 40 });
    expect(mmToPt(0)).toBe(0);
  });
});
