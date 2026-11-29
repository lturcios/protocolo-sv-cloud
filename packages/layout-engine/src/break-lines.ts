/**
 * Greedy line breaking (spec 06 §6.2): a word joins the line while `width + space + word` fits
 * the usable width; otherwise the line closes and the word starts the next one. A word wider
 * than a whole line is split by characters with a trailing "-" (`FORCED_ONLY`, the hyphen counts
 * in the width) or placed whole and overflowing (`NONE`); both emit WORD_TOO_LONG.
 *
 * Widths are compared in integer font units: words are sums of integer advances and the usable
 * width is converted to units once, so the decision has no floating-point drift. All fonts of a
 * family must share `unitsPerEm` (Liberation: 2048) for those sums to be comparable.
 */
import type { FontId, TypographyFamily } from '@psv/fonts';
import { fontIdFor } from './fonts/registry.js';
import { PT_TO_MM, type Measurer } from './measure.js';
import type { SegmentStyle, TokenParagraph, Word } from './tokenize.js';

export type Hyphenation = 'NONE' | 'FORCED_ONLY';

export interface BreakOptions {
  readonly measurer: Measurer;
  readonly family: TypographyFamily;
  readonly sizePt: number;
  readonly usableWidthMm: number;
  readonly hyphenation: Hyphenation;
}

export interface PieceSegment {
  readonly text: string;
  readonly style: SegmentStyle;
  readonly fontId: FontId;
  /** Source offsets in the plain text (a forced-split hyphen has none). */
  readonly from: number;
  readonly to: number;
  readonly widthUnits: number;
}

/** A word, or a fragment of a word split by force, placed on a line. */
export interface LinePiece {
  /** Text as drawn; a forced-split fragment ends with "-". */
  readonly text: string;
  readonly segments: readonly PieceSegment[];
  readonly from: number;
  readonly to: number;
  readonly widthUnits: number;
  /** Natural space after this piece in the style of its last segment; 0 at the end of a line. */
  readonly spaceAfterUnits: number;
  readonly hyphenated: boolean;
}

/** WRAP: the next word did not fit; BREAK: forced break; PARAGRAPH: end of the paragraph. */
export type LineEnd = 'WRAP' | 'BREAK' | 'PARAGRAPH';

export interface BrokenLine {
  readonly pieces: readonly LinePiece[];
  readonly end: LineEnd;
  /** Natural width: pieces plus the spaces between them, in font units. */
  readonly widthUnits: number;
  /** Space after the last piece in its style (before a blank fill); 0 for an empty line. */
  readonly trailingSpaceUnits: number;
  /** Source range of the words; an empty line has from = to at its break or paragraph end. */
  readonly from: number;
  readonly to: number;
}

export interface WordTooLongWarning {
  readonly code: 'WORD_TOO_LONG';
  readonly word: string;
  /** Line of this paragraph where the word starts (the layout turns it into a position). */
  readonly lineIndex: number;
}

export interface BrokenParagraph {
  readonly lines: readonly BrokenLine[];
  readonly warnings: readonly WordTooLongWarning[];
  readonly unitsPerEm: number;
}

/** Tolerance in font units (~5e-10 em) for the converted usable width. */
const EPSILON_UNITS = 1e-6;
const HYPHEN = '-';
const COMBINING_MARK = new RegExp(`^${String.fromCharCode(92)}p{M}`, 'u');

interface Cluster {
  readonly text: string;
  readonly style: SegmentStyle;
  readonly from: number;
  readonly to: number;
  readonly units: number;
}

type MutablePiece = { -readonly [K in keyof LinePiece]: LinePiece[K] };

class Breaker {
  readonly lines: BrokenLine[] = [];
  readonly warnings: WordTooLongWarning[] = [];
  readonly unitsPerEm: number;
  readonly #options: BreakOptions;
  readonly #limitUnits: number;
  #pieces: MutablePiece[] = [];
  #width = 0;

  constructor(options: BreakOptions) {
    const { family, measurer, sizePt, usableWidthMm } = options;
    if (!Number.isFinite(usableWidthMm) || usableWidthMm <= 0) {
      throw new RangeError('Usable width must be a positive number of millimetres');
    }
    this.#options = options;
    // The regular font of the family sets the units; measureWord also validates sizePt.
    const regular = fontIdFor(family, false, false);
    this.unitsPerEm = measurer.measureWord('', { fontId: regular, sizePt }).unitsPerEm;
    this.#limitUnits = (usableWidthMm * this.unitsPerEm) / (sizePt * PT_TO_MM);
  }

  measure(text: string, style: SegmentStyle): { fontId: FontId; units: number } {
    const { family, measurer, sizePt } = this.#options;
    const fontId = fontIdFor(family, style.bold, style.italic);
    const result = measurer.measureWord(text, { fontId, sizePt });
    if (result.unitsPerEm !== this.unitsPerEm) {
      throw new Error(`Fonts of one family must share unitsPerEm: ${fontId}`);
    }
    return { fontId, units: result.units };
  }

  fits(units: number): boolean {
    return units <= this.#limitUnits + EPSILON_UNITS;
  }

  closeLine(end: LineEnd, emptyAt: number): void {
    const first = this.#pieces[0];
    const last = this.#pieces.at(-1);
    const trailingSpaceUnits = this.#spaceAfterLast();
    if (last !== undefined) last.spaceAfterUnits = 0;
    this.lines.push({
      pieces: this.#pieces,
      end,
      widthUnits: this.#width,
      trailingSpaceUnits,
      from: first?.from ?? emptyAt,
      to: last?.to ?? emptyAt,
    });
    this.#pieces = [];
    this.#width = 0;
  }

  #append(piece: MutablePiece, spaceBefore: number): void {
    const previous = this.#pieces.at(-1);
    if (previous !== undefined) previous.spaceAfterUnits = spaceBefore;
    this.#pieces.push(piece);
    this.#width += spaceBefore + piece.widthUnits;
  }

  /** Space after the last piece of the current line, in the style of its last segment. */
  #spaceAfterLast(): number {
    const style = this.#pieces.at(-1)?.segments.at(-1)?.style;
    return style === undefined ? 0 : this.measure(' ', style).units;
  }

  placeWord(word: Word): void {
    const clusters = this.#clusters(word);
    const whole = this.#piece(clusters, false);
    if (this.#pieces.length > 0) {
      const space = this.#spaceAfterLast();
      if (this.fits(this.#width + space + whole.widthUnits)) {
        this.#append(whole, space);
        return;
      }
      this.closeLine('WRAP', whole.from);
    }
    if (this.fits(whole.widthUnits)) {
      this.#append(whole, 0);
      return;
    }
    this.warnings.push({ code: 'WORD_TOO_LONG', word: word.text, lineIndex: this.lines.length });
    if (this.#options.hyphenation === 'NONE') {
      this.#append(whole, 0);
      return;
    }
    let rest = clusters;
    while (!this.fits(rest.reduce((total, cluster) => total + cluster.units, 0))) {
      const take = this.#fragmentLength(rest);
      this.#append(this.#piece(rest.slice(0, take), true), 0);
      this.closeLine('WRAP', rest[0]?.from ?? whole.from);
      rest = rest.slice(take);
    }
    this.#append(this.#piece(rest, false), 0);
  }

  /** Most leading clusters that fit with a hyphen (at least one, so the loop always advances). */
  #fragmentLength(clusters: readonly Cluster[]): number {
    let units = 0;
    let take = 0;
    for (const [index, cluster] of clusters.entries()) {
      units += cluster.units;
      if (index === clusters.length - 1) break;
      if (!this.fits(units + this.measure(HYPHEN, cluster.style).units)) break;
      take = index + 1;
    }
    return Math.max(take, 1);
  }

  /** A word as indivisible clusters: a code point with its combining marks, one style each. */
  #clusters(word: Word): Cluster[] {
    const clusters: { text: string; style: SegmentStyle; from: number; to: number }[] = [];
    for (const segment of word.segments) {
      let at = segment.from;
      let first = true;
      for (const char of segment.text) {
        const last = clusters.at(-1);
        if (!first && last !== undefined && COMBINING_MARK.test(char)) {
          last.text += char;
          last.to += char.length;
        } else {
          clusters.push({ text: char, style: segment.style, from: at, to: at + char.length });
        }
        at += char.length;
        first = false;
      }
    }
    return clusters.map((cluster) => ({
      ...cluster,
      units: this.measure(cluster.text, cluster.style).units,
    }));
  }

  /** Piece from consecutive clusters; same-style neighbours share a segment. */
  #piece(clusters: readonly Cluster[], hyphenated: boolean): MutablePiece {
    const segments: { -readonly [K in keyof PieceSegment]: PieceSegment[K] }[] = [];
    for (const cluster of clusters) {
      const last = segments.at(-1);
      const { fontId } = this.measure('', cluster.style);
      if (last?.fontId === fontId && sameStyle(last.style, cluster.style)) {
        last.text += cluster.text;
        last.to = cluster.to;
        last.widthUnits += cluster.units;
      } else {
        segments.push({ ...cluster, fontId, widthUnits: cluster.units });
      }
    }
    const last = segments.at(-1);
    if (hyphenated && last !== undefined) {
      last.text += HYPHEN;
      last.widthUnits += this.measure(HYPHEN, last.style).units;
    }
    return {
      text: segments.map((segment) => segment.text).join(''),
      segments,
      from: segments[0]?.from ?? 0,
      to: last?.to ?? 0,
      widthUnits: segments.reduce((total, segment) => total + segment.widthUnits, 0),
      spaceAfterUnits: 0,
      hyphenated,
    };
  }
}

const sameStyle = (a: SegmentStyle, b: SegmentStyle): boolean =>
  a.bold === b.bold && a.italic === b.italic && a.underline === b.underline;

/** Lines of one paragraph (spec 06 §6.2). Every paragraph gives at least one line. */
export function breakParagraph(paragraph: TokenParagraph, options: BreakOptions): BrokenParagraph {
  const breaker = new Breaker(options);
  for (const item of paragraph.items) {
    if (item.kind === 'break') breaker.closeLine('BREAK', item.from);
    else breaker.placeWord(item);
  }
  breaker.closeLine('PARAGRAPH', paragraph.to);
  return { lines: breaker.lines, warnings: breaker.warnings, unitsPerEm: breaker.unitsPerEm };
}
