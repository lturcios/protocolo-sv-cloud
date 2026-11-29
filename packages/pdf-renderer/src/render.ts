/**
 * Render modes of @psv/pdf-renderer (skill psv-pdf-print §Modos). E04-T01 sets up the pages and
 * their size; the content of each mode arrives in its own task: protocol lines (E04-T02), test
 * sheet and calibration sheet (E04-T04), letter documents (E04-T07) and patches (E09).
 *
 * The renderer never decides line breaks or word positions: everything comes from the engine's
 * LayoutResult (ADR-0001).
 */
import { addPage, assertPageSize, createPdf, LETTER, savePdf, type PageSize } from './pdf.js';
import { planCalibration, planTest, type CalibrationInput, type TestInput } from './modes.js';
import { drawPlan, planProtocol, type ProtocolInput, type ProtocolPlan } from './protocol.js';

/** Draws a plan; one blank page when it has none (an empty layout still gives a valid PDF). */
async function renderPlan(
  plan: ProtocolPlan,
  input: Pick<ProtocolInput, 'sheet' | 'fonts' | 'printer'>,
): Promise<Uint8Array> {
  assertPageSize(input.sheet);
  const pdf = await createPdf();
  if (plan.pages.length === 0) addPage(pdf, input.sheet);
  else await drawPlan(pdf, plan, input.sheet, input.fonts, input.printer);
  return savePdf(pdf);
}

/** PROTOCOL: text and blank fill only, no background, on the protocol paper. */
export async function renderProtocol(input: ProtocolInput): Promise<Uint8Array> {
  assertPageSize(input.sheet);
  return renderPlan(planProtocol(input), input);
}

/** TEST: the same pages on plain paper, with the sheet background and the "PRUEBA" mark. */
export async function renderTest(input: TestInput): Promise<Uint8Array> {
  assertPageSize(input.sheet);
  return renderPlan(planTest(input), input);
}

/** CALIBRATION: grid, crosses, profile lines, ruler and instructions, one page per side. */
export async function renderCalibration(input: CalibrationInput): Promise<Uint8Array> {
  assertPageSize(input.sheet);
  return renderPlan(planCalibration(input), input);
}

/** DOCUMENT: free documents on letter paper (content in E04-T07). */
export async function renderDocument(input: { readonly pages?: number }): Promise<Uint8Array> {
  const pdf = await createPdf();
  const pages = Math.max(1, input.pages ?? 1);
  for (let i = 0; i < pages; i++) addPage(pdf, LETTER);
  return savePdf(pdf);
}

export interface PatchInput {
  readonly sheet: PageSize;
  /** Patch items of layoutPatch (E09); only the empty patch is supported until then. */
  readonly items: readonly unknown[];
}

/**
 * PATCH: amendments printed on frozen lines. An empty patch is a blank sheet page (nothing to
 * print); patch items arrive with layoutPatch in E09.
 */
export async function renderPatch(input: PatchInput): Promise<Uint8Array> {
  assertPageSize(input.sheet);
  if (input.items.length > 0) throw new Error('Patch items arrive in E09 (layoutPatch)');
  const pdf = await createPdf();
  addPage(pdf, input.sheet);
  return savePdf(pdf);
}
