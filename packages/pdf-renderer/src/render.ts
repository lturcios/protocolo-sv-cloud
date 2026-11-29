/**
 * Render modes of @psv/pdf-renderer (skill psv-pdf-print §Modos). E04-T01 sets up the pages and
 * their size; the content of each mode arrives in its own task: protocol lines (E04-T02), test
 * sheet and calibration sheet (E04-T04), letter documents (E04-T07) and patches (E09).
 *
 * The renderer never decides line breaks or word positions: everything comes from the engine's
 * LayoutResult (ADR-0001).
 */
import type { LayoutResult } from '@psv/layout-engine';
import { addPage, assertPageSize, createPdf, LETTER, savePdf, type PageSize } from './pdf.js';

export interface ProtocolInput {
  readonly layout: LayoutResult;
  /** Size of the protocol sheet (from the sheet profile). */
  readonly sheet: PageSize;
}

/** One page per real side used by the layout; a single blank page when there is none. */
async function sidePages(input: ProtocolInput): Promise<Uint8Array> {
  assertPageSize(input.sheet);
  const pdf = await createPdf();
  const sides = Math.max(1, input.layout.sidesUsed.length);
  for (let i = 0; i < sides; i++) addPage(pdf, input.sheet);
  return savePdf(pdf);
}

/** PROTOCOL: text and blank fill only, no background, on the protocol paper. */
export function renderProtocol(input: ProtocolInput): Promise<Uint8Array> {
  return sidePages(input);
}

/** TEST: the same pages on plain paper, with the sheet background and a "PRUEBA" mark (E04-T04). */
export function renderTest(input: ProtocolInput): Promise<Uint8Array> {
  return sidePages(input);
}

/** CALIBRATION: one sheet-sized page with the calibration marks (content in E04-T04). */
export async function renderCalibration(input: { readonly sheet: PageSize }): Promise<Uint8Array> {
  assertPageSize(input.sheet);
  const pdf = await createPdf();
  addPage(pdf, input.sheet);
  return savePdf(pdf);
}

/** DOCUMENT: free documents on letter paper (content in E04-T07). */
export async function renderDocument(input: { readonly pages?: number }): Promise<Uint8Array> {
  const pdf = await createPdf();
  const pages = Math.max(1, input.pages ?? 1);
  for (let i = 0; i < pages; i++) addPage(pdf, LETTER);
  return savePdf(pdf);
}

/** PATCH: amendments printed on frozen lines; arrives with layoutPatch in E09. */
export function renderPatch(): Promise<Uint8Array> {
  return Promise.reject(new Error('renderPatch arrives in E09 (layoutPatch)'));
}
