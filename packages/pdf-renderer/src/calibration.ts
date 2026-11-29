/**
 * Printer profiles and two-point calibration (FR-PRN-01, FR-PRN-03; skill psv-pdf-print).
 *
 * A printer feeds and scales the paper a little differently on each side. The correction for
 * one side is `x' = x·scaleX + dxMm`, `y' = y·scaleY + dyMm` (millimetres from the top-left
 * corner of the sheet), applied to the whole page, glyphs included, as a PDF matrix.
 *
 * Calibration: the notary prints the calibration sheet without correction and reports how many
 * mm the marks moved at two reference points (positive to the right and down). The printer is
 * modelled as a straight line per axis, `printed = α + β·requested`, so the correction that
 * undoes it exactly is `scale = 1/β` and `offset = −α/β`. (The linear formula
 * `scale = 1 − (d2 − d1)/(x2 − x1)` is only its first-order approximation and misses by up to
 * ~0.0024 at the ends of the range: almost 1 mm at the edge of the sheet.)
 */
import { mmToPt } from './units.js';

/** Correction for one side (same shape as `PrinterOffsets` of @psv/api-contract). */
export interface PrinterOffsets {
  readonly dxMm: number;
  readonly dyMm: number;
  readonly scaleX: number;
  readonly scaleY: number;
}

/** Front and back may need different corrections (FR-PRN-01). */
export interface PrinterProfile {
  readonly FRENTE: PrinterOffsets;
  readonly VUELTO: PrinterOffsets;
}

export const IDENTITY_OFFSETS: PrinterOffsets = Object.freeze({
  dxMm: 0,
  dyMm: 0,
  scaleX: 1,
  scaleY: 1,
});

/** FR-PRN-01 ranges: offset ±10 mm, scale 0.950–1.050. */
const OFFSET_LIMIT_MM = 10;
const SCALE_MIN = 0.95;
const SCALE_MAX = 1.05;
const RANGE_EPSILON = 1e-9;

export interface PointMm {
  readonly xMm: number;
  readonly yMm: number;
}

/** How far the printed mark landed from where it should be (positive right and down). */
export interface Deviation {
  readonly dxMm: number;
  readonly dyMm: number;
}

export interface CalibrationWarning {
  readonly code: 'OUT_OF_RANGE';
  readonly field: keyof PrinterOffsets;
  /** The exact value the observations call for. */
  readonly value: number;
  /** The FR-PRN-01 limit used instead. */
  readonly limitedTo: number;
}

export interface CalibrationResult {
  /** Exact correction, limited to the FR-PRN-01 ranges. */
  readonly offsets: PrinterOffsets;
  /** The same, rounded to the FR-PRN-01 steps (0.1 mm, 0.001) for storing in the profile. */
  readonly stepped: PrinterOffsets;
  readonly warnings: readonly CalibrationWarning[];
}

export function applyOffsets(point: PointMm, offsets: PrinterOffsets): PointMm {
  return {
    xMm: point.xMm * offsets.scaleX + offsets.dxMm,
    yMm: point.yMm * offsets.scaleY + offsets.dyMm,
  };
}

/** Scale and offset that undo `printed = α + β·requested` on one axis. */
function solveAxis(
  p1: number,
  p2: number,
  d1: number,
  d2: number,
): { scale: number; offset: number } {
  if (p1 === p2) throw new RangeError('Calibration points must differ on both axes');
  const beta = 1 + (d2 - d1) / (p2 - p1);
  const alpha = d1 - (beta - 1) * p1;
  return { scale: 1 / beta, offset: -alpha / beta };
}

const withoutNegativeZero = (n: number): number => (n === 0 ? 0 : n);

export function solveCalibration(
  p1: PointMm,
  p2: PointMm,
  obs1: Deviation,
  obs2: Deviation,
): CalibrationResult {
  const x = solveAxis(p1.xMm, p2.xMm, obs1.dxMm, obs2.dxMm);
  const y = solveAxis(p1.yMm, p2.yMm, obs1.dyMm, obs2.dyMm);
  const warnings: CalibrationWarning[] = [];
  const limit = (field: keyof PrinterOffsets, value: number, min: number, max: number): number => {
    const limited = Math.min(max, Math.max(min, value));
    // A value at the limit may come out 1e-15 past it; only a real excess is reported.
    if (Math.abs(limited - value) > RANGE_EPSILON) {
      warnings.push({ code: 'OUT_OF_RANGE', field, value, limitedTo: limited });
    }
    return limited;
  };
  const offsets: PrinterOffsets = {
    dxMm: limit('dxMm', x.offset, -OFFSET_LIMIT_MM, OFFSET_LIMIT_MM),
    dyMm: limit('dyMm', y.offset, -OFFSET_LIMIT_MM, OFFSET_LIMIT_MM),
    scaleX: limit('scaleX', x.scale, SCALE_MIN, SCALE_MAX),
    scaleY: limit('scaleY', y.scale, SCALE_MIN, SCALE_MAX),
  };
  const stepped: PrinterOffsets = {
    dxMm: withoutNegativeZero(Math.round(offsets.dxMm * 10) / 10),
    dyMm: withoutNegativeZero(Math.round(offsets.dyMm * 10) / 10),
    scaleX: Math.round(offsets.scaleX * 1000) / 1000,
    scaleY: Math.round(offsets.scaleY * 1000) / 1000,
  };
  return { offsets, stepped, warnings };
}

export const isIdentity = (offsets: PrinterOffsets): boolean =>
  offsets.dxMm === 0 && offsets.dyMm === 0 && offsets.scaleX === 1 && offsets.scaleY === 1;

/**
 * The correction as a PDF matrix [a b c d e f] in points, for a page `heightMm` tall: the plan
 * stays in uncorrected millimetres and the matrix moves and scales everything drawn after it.
 * (PDF y grows upwards from the bottom edge, hence the term in f.)
 */
export function pageMatrix(
  offsets: PrinterOffsets,
  heightMm: number,
): [number, number, number, number, number, number] {
  return [
    offsets.scaleX,
    0,
    0,
    offsets.scaleY,
    mmToPt(offsets.dxMm),
    mmToPt(heightMm * (1 - offsets.scaleY) - offsets.dyMm),
  ];
}
