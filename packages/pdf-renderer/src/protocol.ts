/**
 * Protocol lines on the page (E04-T02, skill psv-pdf-print §Principios). Two steps:
 *
 * 1. `planProtocol` turns the engine's LayoutResult into a plain drawing plan in millimetres
 *    (texts and lines per side). It decides nothing about breaks or word positions: every word
 *    and segment is drawn at the `xMm` the engine computed, on the line's baseline.
 * 2. The plan is executed with pdf-lib, embedding a subset of only the fonts the plan uses.
 *
 * Width parity with the engine: the engine measures a word as the sum of the glyph advances of
 * its code points (no shaping). pdf-lib encodes text through fontkit's layout, so every glyph
 * substitution feature is turned off (`NO_SUBSTITUTIONS`) and a character without a glyph is
 * drawn as "?", the way the engine measured it.
 */
import fontkit from '@pdf-lib/fontkit';
import { fontInfo, type FontId, type TypographyFamily } from '@psv/fonts';
import {
  createFontRegistry,
  createMeasurer,
  fontIdFor,
  PT_TO_MM,
  type Filler,
  type LaidOutLine,
  type LayoutResult,
} from '@psv/layout-engine';
import {
  concatTransformationMatrix,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  type PDFDocument,
  type PDFFont,
} from 'pdf-lib';
import { isIdentity, pageMatrix, type PrinterProfile } from './calibration.js';
import { addPage, type PageSize } from './pdf.js';
import { mmToPt } from './units.js';

/** Font bytes from @psv/fonts (`loadFontBytes` in Node, fetched files in the browser). */
export type FontBytes = (fontId: FontId) => Uint8Array;

/** The part of the instrument's typography the renderer needs (dashes of the blank fill). */
export interface ProtocolTypography {
  readonly family: TypographyFamily;
  readonly sizePt: number;
}

export interface ProtocolInput {
  readonly layout: LayoutResult;
  /** Size of the protocol sheet (from the sheet profile). */
  readonly sheet: PageSize;
  readonly fonts: FontBytes;
  readonly typography: ProtocolTypography;
  /** Correction of the printer for each side (FR-PRN-01); none = print as laid out. */
  readonly printer?: PrinterProfile;
}

export interface TextOp {
  readonly kind: 'text';
  readonly text: string;
  readonly fontId: FontId;
  readonly sizePt: number;
  readonly xMm: number;
  /** Baseline, from the top edge of the sheet. */
  readonly yMm: number;
}

export interface LineOp {
  readonly kind: 'line';
  readonly x1Mm: number;
  readonly x2Mm: number;
  readonly yMm: number;
  readonly thicknessMm: number;
}

export type DrawOp = TextOp | LineOp;

export interface PagePlan {
  readonly folio: number;
  readonly side: 'FRENTE' | 'VUELTO';
  readonly ops: readonly DrawOp[];
}

export interface ProtocolPlan {
  readonly pages: readonly PagePlan[];
}

/** Underline: baseline + 0.12 × size, 0.06 × size thick (skill psv-pdf-print). */
const UNDERLINE_OFFSET = 0.12;
const RULE_THICKNESS = 0.06;
/** LINE fill: baseline − 0.25 × size (spec 06 §6.4). */
const LINE_FILL_RAISE = 0.25;

/** Every glyph substitution off: one glyph per code point, as the engine measures. */
const NO_SUBSTITUTIONS = {
  ccmp: false,
  locl: false,
  rlig: false,
  liga: false,
  clig: false,
  dlig: false,
  hlig: false,
  calt: false,
  rclt: false,
  kern: false,
  mark: false,
  mkmk: false,
};

/** Fixed font name (without it pdf-lib appends a generated suffix). */
const pdfFontName = (fontId: FontId): string => {
  const { family, style } = fontInfo(fontId);
  return `${family.replace(/ /gu, '')}-${style}`;
};

/** Embeds a subset of a font with no glyph substitutions. */
export function embedPdfFont(
  pdf: PDFDocument,
  fontId: FontId,
  bytes: Uint8Array,
): Promise<PDFFont> {
  pdf.registerFontkit(fontkit);
  return pdf.embedFont(bytes, {
    subset: true,
    customName: pdfFontName(fontId),
    features: NO_SUBSTITUTIONS,
  });
}

/** The drawing plan of every real side used by the layout, in the layout's order. */
export function planProtocol(input: ProtocolInput): ProtocolPlan {
  const { layout, typography } = input;
  const registry = createFontRegistry();
  const measurer = createMeasurer(registry);
  const loaded = (fontId: FontId) => {
    if (!registry.has(fontId)) registry.register(fontId, input.fonts(fontId));
    return registry.font(fontId);
  };
  /** Characters without a glyph become "?", as the engine measured them. */
  const visible = (text: string, fontId: FontId): string => {
    const font = loaded(fontId);
    let out = '';
    for (const char of text) out += font.advance(char.codePointAt(0) ?? 0) === null ? '?' : char;
    return out;
  };
  const fillFont = fontIdFor(typography.family, false, false);
  const sizeMm = typography.sizePt * PT_TO_MM;

  function fillOps(filler: Filler | undefined, line: LaidOutLine): DrawOp[] {
    if (filler === undefined) return [];
    if (filler.kind === 'LINE') {
      return [
        {
          kind: 'line',
          x1Mm: filler.fromMm,
          x2Mm: filler.toMm,
          yMm: line.yMm - LINE_FILL_RAISE * sizeMm,
          thicknessMm: RULE_THICKNESS * sizeMm,
        },
      ];
    }
    loaded(fillFont);
    const dash = measurer.measure('-', { fontId: fillFont, sizePt: typography.sizePt });
    const count = Math.floor((filler.toMm - filler.fromMm) / dash + 1e-9);
    if (count < 1) return [];
    // Whole dashes only, right-aligned so the last one ends exactly at toMm.
    return [
      {
        kind: 'text',
        text: '-'.repeat(count),
        fontId: fillFont,
        sizePt: typography.sizePt,
        xMm: filler.toMm - count * dash,
        yMm: line.yMm,
      },
    ];
  }

  function lineOps(line: LaidOutLine): DrawOp[] {
    const ops: DrawOp[] = [...fillOps(line.leadingFiller, line)];
    for (const word of line.words) {
      const segments = word.segments ?? [{ text: word.text, xMm: word.xMm, style: word.style }];
      segments.forEach((segment, i) => {
        const { fontId, sizePt, underline } = segment.style;
        ops.push({
          kind: 'text',
          text: visible(segment.text, fontId),
          fontId,
          sizePt,
          xMm: segment.xMm,
          yMm: line.yMm,
        });
        if (underline === true) {
          const segmentSizeMm = sizePt * PT_TO_MM;
          ops.push({
            kind: 'line',
            x1Mm: segment.xMm,
            x2Mm: segments[i + 1]?.xMm ?? word.xMm + word.widthMm,
            yMm: line.yMm + UNDERLINE_OFFSET * segmentSizeMm,
            thicknessMm: RULE_THICKNESS * segmentSizeMm,
          });
        }
      });
    }
    ops.push(...fillOps(line.filler, line));
    return ops;
  }

  const pages = layout.sidesUsed.map(({ folio, side }) => ({ folio, side, ops: [] as DrawOp[] }));
  const pageOf = new Map(pages.map((page) => [`${String(page.folio)}:${page.side}`, page]));
  for (const line of layout.lines) {
    if (line.virtual === true) continue; // no paper for it yet
    const page = pageOf.get(`${String(line.folio)}:${line.side}`);
    if (page === undefined)
      throw new Error(`Line on a side missing from sidesUsed: ${String(line.folio)} ${line.side}`);
    page.ops.push(...lineOps(line));
  }
  return { pages };
}

/** Draws the plan: one page per planned side, fonts embedded only when a text uses them. */
export async function drawProtocolPlan(
  pdf: PDFDocument,
  plan: ProtocolPlan,
  sheet: PageSize,
  fonts: FontBytes,
  printer?: PrinterProfile,
): Promise<void> {
  const embedded = new Map<FontId, PDFFont>();
  for (const page of plan.pages) {
    for (const op of page.ops) {
      if (op.kind === 'text' && !embedded.has(op.fontId)) {
        embedded.set(op.fontId, await embedPdfFont(pdf, op.fontId, fonts(op.fontId)));
      }
    }
  }
  const black = rgb(0, 0, 0);
  for (const pagePlan of plan.pages) {
    const page = addPage(pdf, sheet);
    const y = (yMm: number) => mmToPt(sheet.heightMm - yMm);
    // The side's printer correction moves and scales everything drawn on the page.
    const offsets = printer?.[pagePlan.side];
    const corrected = offsets !== undefined && !isIdentity(offsets);
    if (corrected) {
      page.pushOperators(
        pushGraphicsState(),
        concatTransformationMatrix(...pageMatrix(offsets, sheet.heightMm)),
      );
    }
    for (const op of pagePlan.ops) {
      if (op.kind === 'text') {
        const font = embedded.get(op.fontId);
        if (font === undefined) throw new Error(`Font not embedded: ${op.fontId}`);
        page.drawText(op.text, {
          x: mmToPt(op.xMm),
          y: y(op.yMm),
          size: op.sizePt,
          font,
          color: black,
        });
      } else {
        page.drawLine({
          start: { x: mmToPt(op.x1Mm), y: y(op.yMm) },
          end: { x: mmToPt(op.x2Mm), y: y(op.yMm) },
          thickness: mmToPt(op.thicknessMm),
          color: black,
        });
      }
    }
    if (corrected) page.pushOperators(popGraphicsState());
  }
}
