/**
 * Horizontal placement of a broken line (spec 06 §6.3): justified or aligned left.
 *
 * A line is justified when the alignment is JUSTIFY, it was closed by a wrap (not the last line
 * of its paragraph, not a forced break), it has at least two words, and every gap stays within
 * `maxWordGapRatio` times its natural space. Otherwise it is aligned left and `fillable`, so the
 * blank fill (§6.4, E03-T07) can complete it.
 *
 * Positions are computed from the line start each time (natural widths in integer font units,
 * converted once, plus `i × extra / gaps`), never accumulated, so rounding never drifts. The last
 * word of a justified line is placed so it ends exactly at `xEndMm` with the rounded values.
 */
import type { BrokenLine, LinePiece } from './break-lines.js';
import { round4 } from './canonical.js';
import { unitsToMm, type TextStyle } from './measure.js';

export type LineAlign = 'JUSTIFY' | 'LEFT' | 'CENTER';

/** `Typography.blankFill` (spec 06 §5, DR-040). */
export type BlankFill = 'DASHES' | 'LINE' | 'NONE';

/** Blank fill drawn by the renderer between `fromMm` and `toMm` (spec 06 §6.4). */
export interface Filler {
  readonly fromMm: number;
  readonly toMm: number;
  readonly kind: 'DASHES' | 'LINE';
}

export interface PositionOptions {
  readonly unitsPerEm: number;
  readonly sizePt: number;
  readonly xStartMm: number;
  readonly xEndMm: number;
  readonly align: LineAlign;
  /** Above this many natural spaces per gap, the line is aligned left (spec 06 §5). */
  readonly maxWordGapRatio: number;
  readonly blankFill: BlankFill;
  /** A filler shorter than this is not drawn (spec 06 §5, default 3 mm). */
  readonly fillerMinMm: number;
}

export interface LaidOutSegment {
  readonly text: string;
  readonly xMm: number;
  readonly style: TextStyle;
}

/** A placed word (spec 06 §2 `LaidOutWord`). */
export interface LaidOutWord {
  readonly text: string;
  readonly xMm: number;
  readonly widthMm: number;
  /** Style of the word; the first segment's when it has several. */
  readonly style: TextStyle;
  /** Only for words with mixed styles. */
  readonly segments?: readonly LaidOutSegment[];
  /** Only on forced-split fragments (text ends with "-"). */
  readonly hyphenated?: true;
}

export interface PositionedLine {
  readonly xStartMm: number;
  readonly xEndMm: number;
  readonly words: readonly LaidOutWord[];
  readonly justified: boolean;
  /** Aligned left: the blank fill may complete it (§6.4). */
  readonly fillable: boolean;
  /** End of the last word, or `xStartMm` for an empty line. */
  readonly contentEndMm: number;
  /** Fill after the text up to `xEndMm` (§6.4); for CENTER, the right-hand one. */
  readonly filler?: Filler;
  /** CENTER only: fill from `xStartMm` up to the text, symmetric to `filler` (§6.7, DR-041). */
  readonly leadingFiller?: Filler;
}

/**
 * Tolerance for the fill minimum: coordinates are 4-decimal values, so a length equal to the
 * minimum may come out 1e-14 short after a subtraction (layout-qa A1).
 */
const FILL_EPSILON_MM = 1e-9;

function styleOf(fontId: TextStyle['fontId'], sizePt: number, underline: boolean): TextStyle {
  return underline ? { fontId, sizePt, underline: true } : { fontId, sizePt };
}

/** Places the words of `line` between `xStartMm` and `xEndMm`. */
export function positionLine(line: BrokenLine, options: PositionOptions): PositionedLine {
  const { unitsPerEm, sizePt, xStartMm, xEndMm, align, maxWordGapRatio } = options;
  if (!(xEndMm > xStartMm)) throw new RangeError('xEndMm must be greater than xStartMm');
  if (!Number.isFinite(options.fillerMinMm) || options.fillerMinMm < 0) {
    throw new RangeError('fillerMinMm must be a number ≥ 0');
  }
  const mm = (units: number) => unitsToMm(units, unitsPerEm, sizePt);
  const { pieces } = line;
  const gaps = pieces.length - 1;
  const extraMm = xEndMm - xStartMm - mm(line.widthUnits);
  const gapExtraMm = gaps > 0 ? extraMm / gaps : 0;

  const spacesWithinRatio = pieces.slice(0, -1).every((piece) => {
    const spaceMm = mm(piece.spaceAfterUnits);
    return spaceMm + gapExtraMm <= maxWordGapRatio * spaceMm;
  });
  const justified =
    align === 'JUSTIFY' && line.end === 'WRAP' && gaps > 0 && extraMm >= 0 && spacesWithinRatio;
  // CENTER: the same margin on both sides; a line wider than the area starts at xStart.
  const lineStartMm =
    align === 'CENTER' && pieces.length > 0 ? xStartMm + Math.max(0, extraMm / 2) : xStartMm;

  let unitsBefore = 0;
  const words = pieces.map((piece, index): LaidOutWord => {
    const widthMm = round4(mm(piece.widthUnits));
    const isLast = index === gaps;
    const xMm =
      justified && isLast
        ? round4(round4(xEndMm) - widthMm)
        : round4(lineStartMm + mm(unitsBefore) + (justified ? index * gapExtraMm : 0));
    unitsBefore += piece.widthUnits + piece.spaceAfterUnits;
    return placeWord(piece, xMm, widthMm, sizePt, mm);
  });

  const last = words.at(-1);
  const contentEndMm = last === undefined ? xStartMm : round4(last.xMm + last.widthMm);
  const placed = { xStartMm, xEndMm, words, justified, fillable: !justified, contentEndMm };
  if (justified || options.blankFill === 'NONE') return placed;
  const fill = {
    kind: options.blankFill,
    minMm: options.fillerMinMm,
    spaceMm: mm(line.trailingSpaceUnits),
  };
  return { ...placed, ...fillers(placed, align === 'CENTER' ? lineStartMm : null, fill) };
}

/**
 * Blank fill of a line that is not justified. After the text it starts one space (in the style
 * of the last word) after the last word, or at xStart on an empty line, and ends at xEnd. A
 * centered line gets two fillers: the leading one ends one space before the text and the trailing
 * one mirrors it, so both have the same length. Any filler shorter than the minimum is dropped
 * (for CENTER, both).
 */
function fillers(
  line: Pick<PositionedLine, 'xStartMm' | 'xEndMm' | 'words' | 'contentEndMm'>,
  centeredStartMm: number | null,
  fill: { readonly kind: 'DASHES' | 'LINE'; readonly minMm: number; readonly spaceMm: number },
): Pick<PositionedLine, 'filler' | 'leadingFiller'> {
  const { xStartMm, xEndMm, words, contentEndMm } = line;
  const { kind, minMm, spaceMm } = fill;
  if (centeredStartMm !== null && words.length > 0) {
    const leadingTo = round4(centeredStartMm - spaceMm);
    const trailingFrom = round4(xStartMm + xEndMm - leadingTo);
    if (Math.min(leadingTo - xStartMm, xEndMm - trailingFrom) < minMm - FILL_EPSILON_MM) return {};
    return {
      leadingFiller: { fromMm: xStartMm, toMm: leadingTo, kind },
      filler: { fromMm: trailingFrom, toMm: xEndMm, kind },
    };
  }
  const fromMm = words.length === 0 ? xStartMm : round4(contentEndMm + spaceMm);
  return xEndMm - fromMm < minMm - FILL_EPSILON_MM
    ? {}
    : { filler: { fromMm, toMm: xEndMm, kind } };
}

function placeWord(
  piece: LinePiece,
  xMm: number,
  widthMm: number,
  sizePt: number,
  mm: (units: number) => number,
): LaidOutWord {
  const [first] = piece.segments;
  if (first === undefined) throw new RangeError('A line piece has at least one segment');
  const style = styleOf(first.fontId, sizePt, first.style.underline);
  let word: LaidOutWord = { text: piece.text, xMm, widthMm, style };
  if (piece.segments.length > 1) {
    let unitsBefore = 0;
    const segments = piece.segments.map((segment): LaidOutSegment => {
      const placed = {
        text: segment.text,
        xMm: round4(xMm + mm(unitsBefore)),
        style: styleOf(segment.fontId, sizePt, segment.style.underline),
      };
      unitsBefore += segment.widthUnits;
      return placed;
    });
    word = { ...word, segments };
  }
  return piece.hyphenated ? { ...word, hyphenated: true } : word;
}
