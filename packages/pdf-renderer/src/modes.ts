/**
 * Test sheet and calibration sheet (E04-T04; FR-PRT-02, FR-PRN-02, docs/10 P-08).
 *
 * - TEST: the protocol pages on plain paper, with the sheet's background image under the text
 *   and the diagonal mark "PRUEBA – NO ES PROTOCOLO" over it. The background is drawn inside the
 *   printer correction like the text, so on bond paper it lines up with a real protocol sheet.
 * - CALIBRATION: one page per side with a 10 mm grid, four crosses 15 mm from the edges (P1 top
 *   left and P2 bottom right are the two points the notary measures), the lines of the sheet
 *   profile, a millimetre ruler and the instructions in Spanish.
 */
import type { FontId } from '@psv/fonts';
import {
  createFontRegistry,
  createMeasurer,
  round4,
  type SheetGeometry,
  type SideGeometry,
} from '@psv/layout-engine';
import type { PointMm, PrinterProfile } from './calibration.js';
import type { PageSize } from './pdf.js';
import {
  assertImage,
  planProtocol,
  type DrawOp,
  type FontBytes,
  type PagePlan,
  type ProtocolInput,
  type ProtocolPlan,
} from './protocol.js';

type Side = 'FRENTE' | 'VUELTO';

export const TEST_MARK = 'PRUEBA – NO ES PROTOCOLO';

/** Printed on every calibration page; the first line is FR-PRN-02 CA1 verbatim. */
export const CALIBRATION_INSTRUCTIONS = [
  'Imprimir al 100%, sin ajustar a página, sin márgenes adicionales',
  'Imprima esta hoja en papel bond y superpóngala a una hoja de protocolo, contra la luz.',
  'Mida cuántos milímetros se corrió la cruz P1 (arriba a la izquierda) y la cruz P2 (abajo a',
  'la derecha): hacia la derecha o la izquierda, y hacia abajo o arriba.',
] as const;

export interface TestInput extends ProtocolInput {
  /** Image of the sheet per side (PNG or JPEG), drawn under the text. */
  readonly background?: Partial<Record<Side, Uint8Array>>;
}

export interface CalibrationInput {
  readonly sheet: SheetGeometry;
  readonly fonts: FontBytes;
  /** Sides to print; both by default. */
  readonly sides?: readonly Side[];
  readonly printer?: PrinterProfile;
}

const BACKGROUND_OPACITY = 0.35; // same as the sheet view (skill psv-frontend-react)
const MARK_FONT: FontId = 'liberation-sans-bold';
const MARK_GRAY = 0.5;
const MARK_OPACITY = 0.35;
/** The mark spans this share of the sheet diagonal. */
const MARK_DIAGONAL_SHARE = 0.75;

const GRID_STEP_MM = 10;
const GRID_GRAY = 0.8;
const THIN_MM = 0.1; // not-legal: width of the grid and ruler lines
const CROSS_INSET_MM = 15; // not-legal: FR-PRN-02 calibration crosses, 15 mm from each edge
const CROSS_ARM_MM = 5;

/** P1 (top left) and P2 (bottom right): the crosses measured to calibrate (FR-PRN-03). */
export function calibrationPoints(size: PageSize): { readonly p1: PointMm; readonly p2: PointMm } {
  return {
    p1: { xMm: CROSS_INSET_MM, yMm: CROSS_INSET_MM },
    p2: { xMm: size.widthMm - CROSS_INSET_MM, yMm: size.heightMm - CROSS_INSET_MM },
  };
}
const CROSS_THICKNESS_MM = 0.25;
const PROFILE_LINE_GRAY = 0.45;
const PROFILE_LINE_MM = 0.15;
const RULER_TICK_MM = { one: 2, five: 3.5, ten: 5 } as const;
const LABEL_FONT: FontId = 'liberation-sans';
const LABEL_PT = 6;
const INSTRUCTION_PT = 9;
const INSTRUCTION_X_MM = 30;
const INSTRUCTION_TOP_MM = 60;
const INSTRUCTION_LEADING_MM = 5;

/** Protocol pages with the background first and the diagonal mark last. */
export function planTest(input: TestInput): ProtocolPlan {
  for (const bytes of Object.values(input.background ?? {})) assertImage(bytes);
  const registry = createFontRegistry();
  registry.register(MARK_FONT, input.fonts(MARK_FONT));
  const measurer = createMeasurer(registry);
  const { widthMm, heightMm } = input.sheet;
  // Baseline from bottom-left towards top-right; its middle on the centre of the sheet.
  const angle = Math.atan2(heightMm, widthMm);
  const markWidthAt1Pt = measurer.measure(TEST_MARK, { fontId: MARK_FONT, sizePt: 1 });
  const sizePt = (MARK_DIAGONAL_SHARE * Math.hypot(widthMm, heightMm)) / markWidthAt1Pt;
  const half = (markWidthAt1Pt * sizePt) / 2;
  const mark: DrawOp = {
    kind: 'text',
    text: TEST_MARK,
    fontId: MARK_FONT,
    sizePt,
    xMm: widthMm / 2 - half * Math.cos(angle),
    yMm: heightMm / 2 + half * Math.sin(angle),
    rotateDeg: (angle * 180) / Math.PI,
    gray: MARK_GRAY,
    opacity: MARK_OPACITY,
  };
  const pages = planProtocol(input).pages.map((page): PagePlan => {
    const background = input.background?.[page.side];
    const under: DrawOp[] =
      background === undefined
        ? []
        : [
            {
              kind: 'image',
              bytes: background,
              xMm: 0,
              yMm: 0,
              widthMm,
              heightMm,
              opacity: BACKGROUND_OPACITY,
            },
          ];
    return { ...page, ops: [...under, ...page.ops, mark] };
  });
  return { pages };
}

const line = (
  x1Mm: number,
  y1Mm: number,
  x2Mm: number,
  y2Mm: number,
  thicknessMm: number,
  gray?: number,
): DrawOp =>
  gray === undefined
    ? { kind: 'line', x1Mm, y1Mm, x2Mm, y2Mm, thicknessMm }
    : { kind: 'line', x1Mm, y1Mm, x2Mm, y2Mm, thicknessMm, gray };

const label = (text: string, xMm: number, yMm: number, sizePt = LABEL_PT): DrawOp => ({
  kind: 'text',
  text,
  fontId: LABEL_FONT,
  sizePt,
  xMm,
  yMm,
});

function calibrationOps(sheet: SheetGeometry, side: Side): DrawOp[] {
  const { widthMm, heightMm } = sheet;
  const geometry: SideGeometry = sheet.sides[side];
  const ops: DrawOp[] = [];

  // 10 mm grid over the whole sheet.
  for (let x = GRID_STEP_MM; x < widthMm; x += GRID_STEP_MM)
    ops.push(line(x, 0, x, heightMm, THIN_MM, GRID_GRAY));
  for (let y = GRID_STEP_MM; y < heightMm; y += GRID_STEP_MM)
    ops.push(line(0, y, widthMm, y, THIN_MM, GRID_GRAY));

  // The lines of the sheet profile, between the side's margins.
  const xEnd = round4(widthMm - geometry.marginRightMm);
  for (let i = 0; i < geometry.lineCount; i++) {
    const y = round4(
      geometry.baselinesMm?.[i] ?? geometry.firstBaselineMm + i * geometry.linePitchMm,
    );
    ops.push(line(geometry.marginLeftMm, y, xEnd, y, PROFILE_LINE_MM, PROFILE_LINE_GRAY));
  }

  // Millimetre ruler along the top edge: a number every 10 mm.
  for (let mm = 0; mm <= widthMm; mm++) {
    const length =
      mm % 10 === 0 ? RULER_TICK_MM.ten : mm % 5 === 0 ? RULER_TICK_MM.five : RULER_TICK_MM.one;
    ops.push(line(mm, 0, mm, length, THIN_MM));
    if (mm % 10 === 0) ops.push(label(String(mm), mm + 0.5, RULER_TICK_MM.ten + 2.5));
  }

  // Crosses 15 mm from each edge; P1 and P2 are the points of the calibration form.
  const left = CROSS_INSET_MM;
  const right = widthMm - CROSS_INSET_MM;
  const top = CROSS_INSET_MM;
  const bottom = heightMm - CROSS_INSET_MM;
  for (const [x, y] of [
    [left, top],
    [right, top],
    [left, bottom],
    [right, bottom],
  ] as const) {
    ops.push(line(x - CROSS_ARM_MM, y, x + CROSS_ARM_MM, y, CROSS_THICKNESS_MM));
    ops.push(line(x, y - CROSS_ARM_MM, x, y + CROSS_ARM_MM, CROSS_THICKNESS_MM));
  }
  ops.push(label('P1', left + 1.5, top - 1.5, INSTRUCTION_PT));
  ops.push(label('P2', right + 1.5, bottom - 1.5, INSTRUCTION_PT));

  // Instructions and the side.
  CALIBRATION_INSTRUCTIONS.forEach((text, i) => {
    ops.push(
      label(
        text,
        INSTRUCTION_X_MM,
        INSTRUCTION_TOP_MM + i * INSTRUCTION_LEADING_MM,
        INSTRUCTION_PT,
      ),
    );
  });
  ops.push(
    label(
      `Cara: ${side}`,
      INSTRUCTION_X_MM,
      INSTRUCTION_TOP_MM + CALIBRATION_INSTRUCTIONS.length * INSTRUCTION_LEADING_MM,
      INSTRUCTION_PT,
    ),
  );
  return ops;
}

/** One calibration page per requested side (FRENTE and VUELTO by default). */
export function planCalibration(input: CalibrationInput): ProtocolPlan {
  const sides = input.sides ?? (['FRENTE', 'VUELTO'] as const);
  return {
    pages: sides.map((side) => ({ folio: 0, side, ops: calibrationOps(input.sheet, side) })),
  };
}
