/**
 * Tokenization (spec 06 §6.1): a `ResolvedDoc` becomes paragraphs of words and forced breaks,
 * each with its `[from, to)` offsets in the normalized plain text (the `src` of FR-LAY-08).
 *
 * The document is first normalized with `normalizeDoc` from @psv/domain, the same core behind
 * `toPlainText` and the ProseMirror position maps, so the offsets here can never disagree with
 * them. Normalizing an already normalized document changes nothing.
 *
 * After normalization words are split at " " (U+0020), except a space that carries a combining
 * mark, which normalization keeps as a character. A no-break space kept with `keepNbsp` stays
 * inside its word. Upper case is already applied to the text.
 */
import {
  LINE_BREAK_CHAR,
  normalizeDoc,
  type NormalizeOptions,
  type ParagraphAlign,
  type ResolvedDoc,
  type TextRun,
} from '@psv/domain';

/** Style marks that change how a segment is drawn (upper case is already in the text). */
export interface SegmentStyle {
  readonly bold: boolean;
  readonly italic: boolean;
  readonly underline: boolean;
}

export interface WordSegment {
  readonly text: string;
  readonly style: SegmentStyle;
  readonly from: number;
  readonly to: number;
}

export interface Word {
  readonly kind: 'word';
  readonly text: string;
  /** One or more segments; adjacent runs with the same style are merged. */
  readonly segments: readonly WordSegment[];
  readonly from: number;
  readonly to: number;
}

/** Forced line break (Shift+Enter): ends the line without justifying it. */
export interface LineBreak {
  readonly kind: 'break';
  /** Offset of the LINE_BREAK_CHAR in the plain text. */
  readonly from: number;
  readonly to: number;
}

export interface TokenParagraph {
  readonly index: number;
  readonly align?: ParagraphAlign;
  readonly items: readonly (Word | LineBreak)[];
  readonly from: number;
  readonly to: number;
}

export interface TokenizedDoc {
  /** Normalized plain text: paragraphs joined by a newline, breaks as LINE_BREAK_CHAR. */
  readonly text: string;
  readonly paragraphs: readonly TokenParagraph[];
}

const PARAGRAPH_SEPARATOR = String.fromCharCode(10);
const SPACE_CODE = 0x20;
const FIRST_COMBINING_MARK = 0x300;
const MARK_AT = new RegExp(`${String.fromCharCode(92)}p{M}`, 'uy');

/**
 * A U+0020 separates words unless a combining mark follows it in the same run: @psv/domain keeps
 * "space + mark" as one character cluster (never collapsed or trimmed), so it belongs to a word
 * (layout-qa B1). Marks start at U+0300, so the usual case needs no regular expression.
 */
function isSeparator(text: string, index: number): boolean {
  if (text.charCodeAt(index) !== SPACE_CODE) return false;
  const next = index + 1;
  if (next >= text.length || text.charCodeAt(next) < FIRST_COMBINING_MARK) return true;
  MARK_AT.lastIndex = next;
  return !MARK_AT.test(text);
}

const styleOf = (run: TextRun): SegmentStyle => ({
  bold: run.bold === true,
  italic: run.italic === true,
  underline: run.underline === true,
});

const sameStyle = (a: SegmentStyle, b: SegmentStyle): boolean =>
  a.bold === b.bold && a.italic === b.italic && a.underline === b.underline;

/** Style of the space after a word: the style of its last segment (spec 06 §6.1). */
export function spaceStyleAfter(word: Word): SegmentStyle {
  const last = word.segments.at(-1);
  if (last === undefined) throw new RangeError('A word has at least one segment');
  return last.style;
}

interface OpenSegment {
  readonly style: SegmentStyle;
  readonly from: number;
  to: number;
  text: string;
}

/**
 * Builds the words of one paragraph. A segment grows by whole pieces of a run (one slice of the
 * run's own flat string per piece), never character by character, so there is no object or
 * string per character (E03-T12). Slicing the growing plain text instead would flatten it on
 * every word: a quadratic cost.
 */
class ParagraphBuilder {
  readonly items: (Word | LineBreak)[] = [];
  #open: OpenSegment[] = [];

  /** Adds `piece` (plain offsets [from, to)), all with `style`, to the current word. */
  extend(style: SegmentStyle, piece: string, from: number, to: number): void {
    const last = this.#open.at(-1);
    if (last !== undefined && last.to === from && sameStyle(last.style, style)) {
      last.to = to;
      last.text += piece;
    } else {
      this.#open.push({ style, from, to, text: piece });
    }
  }

  endWord(): void {
    const first = this.#open[0];
    const last = this.#open.at(-1);
    if (first === undefined || last === undefined) return;
    const segments = this.#open.map(({ style, from, to, text }): WordSegment => ({
      text,
      style,
      from,
      to,
    }));
    this.items.push({
      kind: 'word',
      text: segments.length === 1 ? first.text : segments.map((segment) => segment.text).join(''),
      segments,
      from: first.from,
      to: last.to,
    });
    this.#open = [];
  }

  addBreak(at: number): void {
    this.endWord();
    this.items.push({ kind: 'break', from: at, to: at + 1 });
  }
}

/** Paragraphs of words and breaks with plain-text offsets (spec 06 §3, §6.1). */
export function tokenizeDoc(doc: ResolvedDoc, options: NormalizeOptions = {}): TokenizedDoc {
  const normalized = normalizeDoc(doc, options);
  let text = '';
  const paragraphs = normalized.paragraphs.map((paragraph, index): TokenParagraph => {
    if (index > 0) text += PARAGRAPH_SEPARATOR;
    const from = text.length;
    const builder = new ParagraphBuilder();
    for (const run of paragraph.runs) {
      if (run.kind === 'break') {
        builder.addBreak(text.length);
        text += LINE_BREAK_CHAR;
        continue;
      }
      const style = styleOf(run);
      const base = text.length;
      text += run.text;
      // Offsets count code units; a separator is one unit (" "), so a surrogate pair always stays
      // inside one range.
      let i = 0;
      while (i < run.text.length) {
        if (isSeparator(run.text, i)) {
          builder.endWord();
          i++;
          continue;
        }
        let j = i + 1;
        while (j < run.text.length && !isSeparator(run.text, j)) j++;
        builder.extend(style, run.text.slice(i, j), base + i, base + j);
        i = j;
      }
    }
    builder.endWord();
    const result = { index, items: builder.items, from, to: text.length };
    return paragraph.align === undefined ? result : { ...result, align: paragraph.align };
  });
  return { text, paragraphs };
}
