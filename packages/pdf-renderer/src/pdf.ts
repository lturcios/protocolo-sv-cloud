/**
 * PDF document setup shared by every render mode. Metadata is fixed (no clock, no random ID
 * source) so the same input gives the same bytes (ADR-0002; the full Node = browser check is
 * E04-T05).
 */
import { PDFDocument } from 'pdf-lib';
import { mmToPt } from './units.js';
import { RENDERER_VERSION } from './version.js';

/** Page size in millimetres. */
export interface PageSize {
  readonly widthMm: number;
  readonly heightMm: number;
}

/** US letter, the size of free documents (quotes, index, closing reasons). */
export const LETTER: PageSize = { widthMm: 215.9, heightMm: 279.4 };

const FIXED_DATE = new Date(0);

export function assertPageSize(size: PageSize): void {
  const valid = (n: number) => Number.isFinite(n) && n > 0;
  if (!valid(size.widthMm) || !valid(size.heightMm)) {
    throw new RangeError('Page width and height must be positive numbers of millimetres');
  }
}

export async function createPdf(): Promise<PDFDocument> {
  const pdf = await PDFDocument.create({ updateMetadata: false });
  pdf.setProducer('Protocolo SV Cloud');
  pdf.setCreator(`psv-pdf-renderer ${RENDERER_VERSION}`);
  pdf.setCreationDate(FIXED_DATE);
  pdf.setModificationDate(FIXED_DATE);
  return pdf;
}

/** Adds a page of `size` (MediaBox [0 0 width height] in points). */
export function addPage(pdf: PDFDocument, size: PageSize) {
  assertPageSize(size);
  return pdf.addPage([mmToPt(size.widthMm), mmToPt(size.heightMm)]);
}

/** Saves without object streams, which keeps the output stable across environments. */
export function savePdf(pdf: PDFDocument): Promise<Uint8Array> {
  return pdf.save({ useObjectStreams: false });
}
