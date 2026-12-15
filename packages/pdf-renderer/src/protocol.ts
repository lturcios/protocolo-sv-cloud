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
  sha256Hex,
  type Filler,
  type FontRegistry,
  type LaidOutLine,
  type LaidOutWord,
  type LayoutResult,
  type Measurer,
} from '@psv/layout-engine';
import {
  concatTransformationMatrix,
  degrees,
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
  /** Counter-clockwise rotation around the start of the baseline (the test mark). */
  readonly rotateDeg?: number;
  /** 0 = black … 1 = white; black when absent. */
  readonly gray?: number;
  readonly opacity?: number;
}

export interface LineOp {
  readonly kind: 'line';
  readonly x1Mm: number;
  readonly y1Mm: number;
  readonly x2Mm: number;
  readonly y2Mm: number;
  readonly thicknessMm: number;
  /** 0 = black … 1 = white; black when absent. */
  readonly gray?: number;
}

/** A PNG or JPEG drawn in the box [xMm, yMm] → [xMm + widthMm, yMm + heightMm] (top-left). */
export interface ImageOp {
  readonly kind: 'image';
  readonly bytes: Uint8Array;
  readonly xMm: number;
  readonly yMm: number;
  readonly widthMm: number;
  readonly heightMm: number;
  readonly opacity?: number;
}

export type DrawOp = TextOp | LineOp | ImageOp;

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

/** Fonts loaded on demand for measuring and drawing, shared by the plans of every mode. */
export interface FontKit {
  readonly registry: FontRegistry;
  readonly measurer: Measurer;
  /** Registers the font the first time it is used. */
  load(fontId: FontId): void;
  /** Characters without a glyph become "?", as the engine measured them. */
  visible(text: string, fontId: FontId): string;
}

export function createFontKit(fonts: FontBytes): FontKit {
  const registry = createFontRegistry();
  const loaded = (fontId: FontId) => {
    if (!registry.has(fontId)) registry.register(fontId, fonts(fontId));
    return registry.font(fontId);
  };
  return {
    registry,
    measurer: createMeasurer(registry),
    load: (fontId) => {
      loaded(fontId);
    },
    visible(text, fontId) {
      const font = loaded(fontId);
      let out = '';
      for (const char of text) out += font.advance(char.codePointAt(0) ?? 0) === null ? '?' : char;
      return out;
    },
  };
}

/**
 * Texts (and underlines) of placed words on the baseline `yMm`: every word and segment at the
 * `xMm` the engine computed.
 */
export function wordOps(words: readonly LaidOutWord[], yMm: number, kit: FontKit): DrawOp[] {
  const ops: DrawOp[] = [];
  for (const word of words) {
    const segments = word.segments ?? [{ text: word.text, xMm: word.xMm, style: word.style }];
    segments.forEach((segment, i) => {
      const { fontId, sizePt, underline } = segment.style;
      ops.push({
        kind: 'text',
        text: kit.visible(segment.text, fontId),
        fontId,
        sizePt,
        xMm: segment.xMm,
        yMm,
      });
      if (underline === true) {
        const segmentSizeMm = sizePt * PT_TO_MM;
        ops.push({
          kind: 'line',
          x1Mm: segment.xMm,
          y1Mm: yMm + UNDERLINE_OFFSET * segmentSizeMm,
          x2Mm: segments[i + 1]?.xMm ?? word.xMm + word.widthMm,
          y2Mm: yMm + UNDERLINE_OFFSET * segmentSizeMm,
          thicknessMm: RULE_THICKNESS * segmentSizeMm,
        });
      }
    });
  }
  return ops;
}

/** The drawing plan of every real side used by the layout, in the layout's order. */
export function planProtocol(input: ProtocolInput): ProtocolPlan {
  const { layout, typography } = input;
  const kit = createFontKit(input.fonts);
  const { measurer } = kit;
  const fillFont = fontIdFor(typography.family, false, false);
  const sizeMm = typography.sizePt * PT_TO_MM;

  function fillOps(filler: Filler | undefined, line: LaidOutLine): DrawOp[] {
    if (filler === undefined) return [];
    if (filler.kind === 'LINE') {
      return [
        {
          kind: 'line',
          x1Mm: filler.fromMm,
          y1Mm: line.yMm - LINE_FILL_RAISE * sizeMm,
          x2Mm: filler.toMm,
          y2Mm: line.yMm - LINE_FILL_RAISE * sizeMm,
          thicknessMm: RULE_THICKNESS * sizeMm,
        },
      ];
    }
    kit.load(fillFont);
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
    ops.push(...wordOps(line.words, line.yMm, kit));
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

type PdfImage = Awaited<ReturnType<PDFDocument['embedPng']>>;

const isPng = (bytes: Uint8Array) =>
  bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
const isJpeg = (bytes: Uint8Array) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

/** Throws RangeError unless the bytes are a PNG or a JPEG. */
export function assertImage(bytes: Uint8Array): void {
  if (!isPng(bytes) && !isJpeg(bytes)) throw new RangeError('Images must be PNG or JPEG');
}

/**
 * Draws a plan: one page per planned side, fonts embedded only when a text uses them, each image
 * embedded once. A side's printer correction moves and scales everything drawn on its page.
 */
export async function drawPlan(
  pdf: PDFDocument,
  plan: ProtocolPlan,
  sheet: PageSize,
  fonts: FontBytes,
  printer?: PrinterProfile,
): Promise<void> {
  const embedded = new Map<FontId, PDFFont>();
  // Keyed by content hash, not by buffer identity: the same image passed as one shared buffer or
  // as two equal copies must embed once and give the same bytes (determinism, ADR-0002).
  const images = new Map<string, PdfImage>();
  for (const page of plan.pages) {
    for (const op of page.ops) {
      if (op.kind === 'text' && !embedded.has(op.fontId)) {
        embedded.set(op.fontId, await embedPdfFont(pdf, op.fontId, fonts(op.fontId)));
      } else if (op.kind === 'image') {
        const key = sha256Hex(op.bytes);
        if (images.has(key)) continue;
        assertImage(op.bytes);
        images.set(
          key,
          isPng(op.bytes) ? await pdf.embedPng(op.bytes) : await pdf.embedJpg(op.bytes),
        );
      }
    }
  }
  const shade = (gray: number | undefined) => rgb(gray ?? 0, gray ?? 0, gray ?? 0);
  for (const pagePlan of plan.pages) {
    const page = addPage(pdf, sheet);
    const y = (yMm: number) => mmToPt(sheet.heightMm - yMm);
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
          color: shade(op.gray),
          ...(op.rotateDeg === undefined ? {} : { rotate: degrees(op.rotateDeg) }),
          ...(op.opacity === undefined ? {} : { opacity: op.opacity }),
        });
      } else if (op.kind === 'line') {
        page.drawLine({
          start: { x: mmToPt(op.x1Mm), y: y(op.y1Mm) },
          end: { x: mmToPt(op.x2Mm), y: y(op.y2Mm) },
          thickness: mmToPt(op.thicknessMm),
          color: shade(op.gray),
        });
      } else {
        const image = images.get(sha256Hex(op.bytes));
        if (image === undefined) throw new Error('Image not embedded');
        page.drawImage(image, {
          x: mmToPt(op.xMm),
          y: y(op.yMm + op.heightMm),
          width: mmToPt(op.widthMm),
          height: mmToPt(op.heightMm),
          ...(op.opacity === undefined ? {} : { opacity: op.opacity }),
        });
      }
    }
    if (corrected) page.pushOperators(popGraphicsState());
  }
}
