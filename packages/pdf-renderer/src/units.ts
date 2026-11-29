/**
 * Millimetres and PDF points (ADR-0002). The layout engine works in millimetres from the top-left
 * corner of the sheet; PDF pages measure in points (1 pt = 1/72 in) from the bottom-left corner.
 */

/** Points per millimetre: 72 / 25.4. */
export const PT_PER_MM = 72 / 25.4;

export function mmToPt(mm: number): number {
  return (mm * 72) / 25.4;
}

export function ptToMm(pt: number): number {
  return (pt * 25.4) / 72;
}

/** A point of the page in PDF units (origin bottom-left). */
export interface PdfPoint {
  readonly x: number;
  readonly y: number;
}

/**
 * Converts a position measured from the top-left corner of a page (the engine's coordinates, in
 * mm) to PDF points measured from the bottom-left corner.
 */
export function pdfPoint(xMm: number, yMm: number, pageHeightMm: number): PdfPoint {
  return { x: mmToPt(xMm), y: mmToPt(pageHeightMm - yMm) };
}
