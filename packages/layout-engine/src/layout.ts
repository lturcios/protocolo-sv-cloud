/**
 * `createLayoutEngine(fonts).layout(input)` (spec 06 §2): the whole pipeline in one pure call.
 *
 * 1. Tokenize the document (normalization of @psv/domain, plain-text offsets).
 * 2. Break each paragraph greedily; line k gets the usable width of its own slot in the book,
 *    because FRENTE and VUELTO have different margins.
 * 3. Place the lines on folios and sides (void folios skipped, virtual folios past the end).
 * 4. Justify or align each line and add its blank fill.
 * 5. Collect warnings and fingerprint input and output with canonical JSON + sha256.
 *
 * Same input and same ENGINE_VERSION ⇒ the same result, byte for byte (FR-LAY-02).
 */
import {
  comparePositions,
  firstPosition,
  lastPosition,
  prevPosition,
  type BookLayout,
  type Position,
  type ResolvedDoc,
  type Side,
} from '@psv/domain';
import type { TypographyFamily } from '@psv/fonts';
import { breakParagraph, type BrokenLine, type Hyphenation } from './break-lines.js';
import { canonicalSha256Hex, round4 } from './canonical.js';
import {
  createLineFlow,
  type FlowBook,
  type LineSlot,
  type SheetGeometry,
  type SideGeometry,
} from './flow.js';
import type { FontRegistry } from './fonts/registry.js';
import {
  positionLine,
  type BlankFill,
  type Filler,
  type LaidOutWord,
  type LineAlign,
} from './justify.js';
import { createMeasurer, type Measurer, type TextStyle } from './measure.js';
import { tokenizeDoc } from './tokenize.js';
import { ENGINE_VERSION } from './version.js';

/** Typography of the instrument (spec 06 §5). */
export interface Typography {
  readonly family: TypographyFamily;
  /** 8–16 pt in steps of 0.5 (FR-LAY-07). */
  readonly sizePt: number;
  readonly align: 'JUSTIFY' | 'LEFT';
  readonly blankFill: BlankFill;
  readonly fillerMinMm: number;
  /** Character the renderer repeats for DASHES. */
  readonly dashChar: '-';
  readonly minWordGapRatio: number;
  readonly maxWordGapRatio: number;
  readonly hyphenation: Hyphenation;
  /** Only CONTINUOUS is specified (§6.6); NEW_LINE is open question OQ-027. */
  readonly paragraphMode: 'CONTINUOUS' | 'NEW_LINE';
  readonly keepNbsp?: boolean;
}

export interface LayoutInput {
  readonly doc: ResolvedDoc;
  readonly sheet: SheetGeometry;
  readonly typography: Typography;
  /** First line to use (1-based line). */
  readonly start: Position;
  readonly book: FlowBook;
  /**
   * Signature lines (DR-020, `ProtocolBook.reservedSignatureLines`): the text must leave at least
   * this many usable lines before the end of the book. Warning only; sheets added to a book being
   * formed (DR-004) are not counted.
   */
  readonly reservedTail?: number;
}

/** A laid-out line (spec 06 §2). */
export interface LaidOutLine {
  readonly seq: number;
  readonly folio: number;
  readonly side: Side;
  readonly lineNo: number;
  readonly yMm: number;
  readonly xStartMm: number;
  readonly xEndMm: number;
  readonly words: readonly LaidOutWord[];
  readonly filler?: Filler;
  readonly leadingFiller?: Filler;
  readonly justified: boolean;
  readonly paragraphIndex: number;
  readonly isParagraphEnd: boolean;
  /** Offsets in the normalized plain text of the document. */
  readonly src: { readonly from: number; readonly to: number };
  /** Words joined by one space (a forced-split fragment keeps its "-"). */
  readonly plainText: string;
  /** Only on lines past the end of the book. */
  readonly virtual?: true;
}

export type LayoutWarning =
  | { readonly code: 'WORD_TOO_LONG'; readonly word: string; readonly at: Position }
  | { readonly code: 'BOOK_OUT_OF_SHEETS'; readonly neededLines: number }
  | { readonly code: 'INVADES_RESERVED_TAIL'; readonly at: Position }
  | { readonly code: 'UNKNOWN_GLYPH'; readonly char: string; readonly at: Position }
  | { readonly code: 'EMPTY_DOCUMENT' };

export interface LayoutResult {
  readonly engineVersion: string;
  /** sha256 of the canonical JSON of the LayoutInput. */
  readonly inputHash: string;
  readonly lines: readonly LaidOutLine[];
  /** Last line used, or `null` for an empty document. */
  readonly end: Position | null;
  /** Next free line (virtual when the book is full). */
  readonly next: Position;
  readonly sidesUsed: readonly { readonly folio: number; readonly side: Side }[];
  readonly warnings: readonly LayoutWarning[];
  /** sha256 of the canonical JSON of `{ lines, end, next }`. */
  readonly outputHash: string;
}

export interface LayoutEngine {
  layout(input: LayoutInput): LayoutResult;
  /** Width in mm, not rounded (useful for tests and the interface). */
  measure(text: string, style: TextStyle): number;
}

function assertTypography(typography: Typography): void {
  const { sizePt, maxWordGapRatio, paragraphMode } = typography;
  if (!Number.isFinite(sizePt) || sizePt < 8 || sizePt > 16 || !Number.isInteger(sizePt * 2)) {
    throw new RangeError('Typography sizePt must be 8–16 pt in steps of 0.5 (FR-LAY-07)');
  }
  if (!Number.isFinite(maxWordGapRatio) || maxWordGapRatio <= 0) {
    throw new RangeError('Typography maxWordGapRatio must be a positive number');
  }
  if (paragraphMode !== 'CONTINUOUS') {
    throw new RangeError(
      `Typography paragraphMode ${String(paragraphMode)} is not specified yet (OQ-027); use CONTINUOUS`,
    );
  }
}

/** First position of the last `reservedTail` usable lines of the book, or null for none. */
const roundedSide = (side: SideGeometry): SideGeometry => {
  const rounded: SideGeometry = {
    lineCount: side.lineCount,
    firstBaselineMm: round4(side.firstBaselineMm),
    linePitchMm: round4(side.linePitchMm),
    marginLeftMm: round4(side.marginLeftMm),
    marginRightMm: round4(side.marginRightMm),
  };
  return side.baselinesMm === undefined
    ? rounded
    : { ...rounded, baselinesMm: side.baselinesMm.map(round4) };
};

/** The sheet as the engine uses it: every length rounded to 4 decimals (spec 06 §5). */
const roundedSheet = (sheet: SheetGeometry): SheetGeometry => ({
  widthMm: round4(sheet.widthMm),
  heightMm: round4(sheet.heightMm),
  sides: { FRENTE: roundedSide(sheet.sides.FRENTE), VUELTO: roundedSide(sheet.sides.VUELTO) },
});

const roundedTypography = (typography: Typography): Typography => ({
  ...typography,
  fillerMinMm: round4(typography.fillerMinMm),
  minWordGapRatio: round4(typography.minWordGapRatio),
  maxWordGapRatio: round4(typography.maxWordGapRatio),
});

function reservedZoneStart(input: LayoutInput): Position | null {
  const tail = input.reservedTail ?? 0;
  if (!Number.isInteger(tail) || tail < 0)
    throw new RangeError('reservedTail must be an integer ≥ 0');
  if (tail === 0) return null;
  const { sides } = input.sheet;
  const book: BookLayout = {
    ...input.book,
    lineCount: { FRENTE: sides.FRENTE.lineCount, VUELTO: sides.VUELTO.lineCount },
  };
  let zoneStart = lastPosition(book);
  for (let i = 1; i < tail && zoneStart !== null; i++) {
    const previous = prevPosition(zoneStart, book);
    if (previous === null) return firstPosition(book);
    zoneStart = previous;
  }
  return zoneStart;
}

const positionOf = (slot: LineSlot): Position => ({
  folio: slot.folio,
  side: slot.side,
  line: slot.lineNo,
});

export function createLayoutEngine(
  fonts: FontRegistry,
  options: { readonly cacheSize?: number } = {},
): LayoutEngine {
  const measurer: Measurer = createMeasurer(fonts, options);

  function layout(input: LayoutInput): LayoutResult {
    assertTypography(input.typography);
    const inputHash = canonicalSha256Hex(input);
    // The hash sees numbers rounded to 4 decimals, so the engine uses them rounded too: the
    // same inputHash then always gives the same output (layout-qa A4).
    const sheet = roundedSheet(input.sheet);
    const typography = roundedTypography(input.typography);
    const { doc, start, book } = input;
    const flow = createLineFlow({ start, book, sheet });
    const zoneStart = reservedZoneStart({ ...input, sheet });
    const tokenized = tokenizeDoc(
      doc,
      typography.keepNbsp === undefined ? {} : { keepNbsp: typography.keepNbsp },
    );

    if (tokenized.text === '') {
      return finish(inputHash, [], flow.result(0), [{ code: 'EMPTY_DOCUMENT' }]);
    }

    // 2. Break: the width of each line comes from its slot.
    const widthAt = (index: number) => {
      const slot = flow.slot(index);
      return slot.xEndMm - slot.xStartMm;
    };
    const broken: { line: BrokenLine; paragraphIndex: number; align: LineAlign }[] = [];
    const wordTooLong: { word: string; lineIndex: number }[] = [];
    let unitsPerEm = 0;
    for (const paragraph of tokenized.paragraphs) {
      const offset = broken.length;
      const result = breakParagraph(paragraph, {
        measurer,
        family: typography.family,
        sizePt: typography.sizePt,
        usableWidthMm: (lineIndex) => widthAt(offset + lineIndex),
        hyphenation: typography.hyphenation,
      });
      unitsPerEm = result.unitsPerEm;
      const align: LineAlign = paragraph.align ?? typography.align;
      for (const line of result.lines)
        broken.push({ line, paragraphIndex: paragraph.index, align });
      for (const warning of result.warnings) {
        wordTooLong.push({ word: warning.word, lineIndex: offset + warning.lineIndex });
      }
    }

    // 3–4. Place and position every line.
    const placed = flow.result(broken.length);
    const lines = broken.map(({ line, paragraphIndex, align }, seq): LaidOutLine => {
      const slot = placed.slots[seq];
      if (slot === undefined) throw new Error('Missing slot');
      const positioned = positionLine(line, {
        unitsPerEm,
        sizePt: typography.sizePt,
        xStartMm: slot.xStartMm,
        xEndMm: slot.xEndMm,
        align,
        maxWordGapRatio: typography.maxWordGapRatio,
        blankFill: typography.blankFill,
        fillerMinMm: typography.fillerMinMm,
      });
      const laidOut: LaidOutLine = {
        seq,
        folio: slot.folio,
        side: slot.side,
        lineNo: slot.lineNo,
        yMm: slot.yMm,
        xStartMm: slot.xStartMm,
        xEndMm: slot.xEndMm,
        words: positioned.words,
        ...(positioned.filler === undefined ? {} : { filler: positioned.filler }),
        ...(positioned.leadingFiller === undefined
          ? {}
          : { leadingFiller: positioned.leadingFiller }),
        justified: positioned.justified,
        paragraphIndex,
        isParagraphEnd: line.end === 'PARAGRAPH',
        src: { from: line.from, to: line.to },
        plainText: positioned.words.map((word) => word.text).join(' '),
      };
      return slot.virtual === true ? { ...laidOut, virtual: true } : laidOut;
    });

    // 5. Warnings, in a fixed order: per line (too long, unknown glyph), then reserved tail and
    // missing sheets.
    const warnings: LayoutWarning[] = [];
    const seenGlyphs = new Set<string>();
    placed.slots.forEach((slot, seq) => {
      const at = positionOf(slot);
      for (const { word } of wordTooLong.filter((warning) => warning.lineIndex === seq)) {
        warnings.push({ code: 'WORD_TOO_LONG', word, at });
      }
      for (const piece of broken[seq]?.line.pieces ?? []) {
        for (const segment of piece.segments) {
          const style = { fontId: segment.fontId, sizePt: typography.sizePt };
          for (const char of measurer.measureWord(segment.text, style).unknownChars) {
            if (seenGlyphs.has(char)) continue;
            seenGlyphs.add(char);
            warnings.push({ code: 'UNKNOWN_GLYPH', char, at });
          }
        }
      }
    });
    if (zoneStart !== null) {
      const invading = placed.slots.find(
        (slot) => slot.virtual === true || comparePositions(positionOf(slot), zoneStart) >= 0,
      );
      if (invading !== undefined)
        warnings.push({ code: 'INVADES_RESERVED_TAIL', at: positionOf(invading) });
    }
    warnings.push(...placed.warnings);
    return finish(inputHash, lines, placed, warnings);
  }

  function finish(
    inputHash: string,
    lines: readonly LaidOutLine[],
    placed: { end: Position | null; next: Position; sidesUsed: LayoutResult['sidesUsed'] },
    warnings: readonly LayoutWarning[],
  ): LayoutResult {
    const { end, next, sidesUsed } = placed;
    return {
      engineVersion: ENGINE_VERSION,
      inputHash,
      lines,
      end,
      next,
      sidesUsed,
      warnings,
      outputHash: canonicalSha256Hex({ lines, end, next }),
    };
  }

  return { layout, measure: (text, style) => measurer.measure(text, style) };
}
