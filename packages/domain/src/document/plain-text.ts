/**
 * Text normalization of a `ResolvedDoc` (spec 06 §3, in this order):
 * 1. Unicode NFC.
 * 2. Tabs and no-break spaces → a single space (no-break spaces kept when `keepNbsp`).
 * 3. Runs of spaces → one space; spaces at the start and end of the paragraph (and around a
 *    forced break) are removed.
 * 4. `upper: true` → `toLocaleUpperCase('es-SV')`.
 * 5. Typographic quotes and dashes are kept as they are.
 *
 * Plain text = paragraphs joined by `\n`; a forced break is `LINE_BREAK_CHAR` (U+2028), so it
 * never collapses and never looks like a paragraph end. Layout `src` offsets refer to it, and
 * `mapPlainToPm` / `mapPmToPlain` translate them to ProseMirror positions and back (FR-LAY-08).
 *
 * `normalizeDoc` and `toPlainText` share one core, so the engine input and the offsets can
 * never disagree. Both take the RAW doc from `pmToResolvedDoc` (positions depend on raw text).
 */
import type { Paragraph, ResolvedDoc, Run, TextRun } from './pm-to-resolved.js';

export const LINE_BREAK_CHAR = '\u2028';
const LOCALE = 'es-SV';

export interface NormalizeOptions {
  /** Keep no-break spaces as content (`typography.keepNbsp`, spec 06 §3 step 2). */
  readonly keepNbsp?: boolean;
}

/** Plain text of a document plus the tables behind the position maps. */
export interface PlainText {
  readonly text: string;
  /** ProseMirror `doc.content.size`. */
  readonly pmSize: number;
  /** plain offset (0..text.length) → ProseMirror position. */
  readonly plainToPmTable: readonly number[];
  /** ProseMirror position (0..pmSize) → plain offset. */
  readonly pmToPlainTable: readonly number[];
}

// Control whitespace, and the line/paragraph separators so U+2028 only ever means a break.
const SPACE_LIKE = new Set([' ', '\t', '\n', '\r', '\v', '\f', '\u2028', '\u2029']);
const NO_BREAK_SPACES = new Set(['\u00A0', '\u202F', '\u2007']);
// A base character with its combining marks: NFC per cluster keeps a source position per output.
const CLUSTER = /\P{M}\p{M}*|\p{M}+/gu;

// The same pattern, sticky, to read one cluster at a given index.
const CLUSTER_AT = new RegExp(CLUSTER.source, 'uy');
const FIRST_COMBINING_MARK = 0x300;

type Token =
  | { kind: 'space'; src: number; run: number }
  | { kind: 'char'; out: string; srcLength: number; src: number; run: number }
  | { kind: 'break'; src: number; run: number };

interface ParagraphResult {
  readonly paragraph: Paragraph;
  readonly text: string;
  /** Source position of each code unit of `text`. */
  readonly srcs: readonly number[];
  readonly contentEnd: number;
}

function tokenize(runs: readonly Run[], contentStart: number, keepNbsp: boolean) {
  const tokens: Token[] = [];
  let pos = contentStart;
  runs.forEach((run, index) => {
    if (run.kind === 'break') {
      tokens.push({ kind: 'break', src: pos, run: index });
      pos += 1;
      return;
    }
    const { text } = run;
    let i = 0;
    while (i < text.length) {
      // Fast path (E03-T12): a code unit below U+0300 whose next unit is also below it is a
      // cluster on its own and NFC leaves it unchanged (checked for every code point below
      // U+0300; the first combining mark is U+0300). Anything else goes through CLUSTER.
      const fast =
        text.charCodeAt(i) < FIRST_COMBINING_MARK &&
        (i + 1 === text.length || text.charCodeAt(i + 1) < FIRST_COMBINING_MARK);
      let cluster: string;
      if (fast) {
        cluster = text.charAt(i);
      } else {
        CLUSTER_AT.lastIndex = i;
        const match = CLUSTER_AT.exec(text);
        if (match === null) throw new Error('Every code point forms a cluster');
        cluster = match[0];
      }
      const src = pos + i;
      const nfc = fast ? cluster : cluster.normalize('NFC');
      if (SPACE_LIKE.has(nfc) || (!keepNbsp && NO_BREAK_SPACES.has(nfc))) {
        tokens.push({ kind: 'space', src, run: index });
      } else {
        const out = run.upper === true ? nfc.toLocaleUpperCase(LOCALE) : nfc;
        tokens.push({ kind: 'char', out, srcLength: cluster.length, src, run: index });
      }
      i += cluster.length;
    }
    pos += run.text.length;
  });
  return { tokens, contentEnd: pos };
}

/** Collapse spaces: keep the first space of a sequence; drop it at line edges. */
function collapse(tokens: readonly Token[]): Token[] {
  const kept: Token[] = [];
  let pending: Token | null = null;
  let atLineStart = true;
  for (const token of tokens) {
    if (token.kind === 'space') {
      if (!atLineStart) pending ??= token;
    } else if (token.kind === 'break') {
      pending = null;
      kept.push(token);
      atLineStart = true;
    } else {
      if (pending !== null) kept.push(pending);
      pending = null;
      kept.push(token);
      atLineStart = false;
    }
  }
  return kept;
}

function processParagraph(
  paragraph: Paragraph,
  contentStart: number,
  keepNbsp: boolean,
): ParagraphResult {
  const { tokens, contentEnd } = tokenize(paragraph.runs, contentStart, keepNbsp);
  const runs: Run[] = [];
  let text = '';
  const srcs: number[] = [];
  // The normalized run being filled and the index of its source run (-1 = none).
  let currentRun: TextRun = { kind: 'text', text: '' };
  let currentIndex = -1;

  for (const token of collapse(tokens)) {
    if (token.kind === 'break') {
      runs.push({ kind: 'break' });
      currentIndex = -1;
      text += LINE_BREAK_CHAR;
      srcs.push(token.src);
      continue;
    }
    const out = token.kind === 'space' ? ' ' : token.out;
    if (currentIndex !== token.run) {
      currentRun = { ...(paragraph.runs[token.run] as TextRun), text: '' };
      currentIndex = token.run;
      runs.push(currentRun);
    }
    currentRun.text += out;
    text += out;
    // Unchanged length: one source position per code unit (surrogate pairs included).
    // Changed length (NFC composition, ß → SS): every unit points at the cluster start.
    const sameLength = token.kind === 'space' || out.length === token.srcLength;
    for (let i = 0; i < out.length; i++) srcs.push(sameLength ? token.src + i : token.src);
  }

  const normalized: Paragraph =
    paragraph.align === undefined ? { runs } : { align: paragraph.align, runs };
  return { paragraph: normalized, text, srcs, contentEnd };
}

function processDoc(doc: ResolvedDoc, options: NormalizeOptions) {
  const keepNbsp = options.keepNbsp === true;
  // ProseMirror: a paragraph opens at `start`, its content begins at start + 1, and the next
  // paragraph opens right after its closing token (contentEnd + 1).
  let start = 0;
  return doc.paragraphs.map((paragraph) => {
    const result = { ...processParagraph(paragraph, start + 1, keepNbsp), start };
    start = result.contentEnd + 1;
    return result;
  });
}

/** Normalized copy of `doc` (raw input from `pmToResolvedDoc`); what the layout engine reads. */
export function normalizeDoc(doc: ResolvedDoc, options: NormalizeOptions = {}): ResolvedDoc {
  return { paragraphs: processDoc(doc, options).map((result) => result.paragraph) };
}

/** Normalizes one string as a single paragraph (steps 1–5; `upper` applies step 4). */
export function normalizeText(
  text: string,
  options: NormalizeOptions & { readonly upper?: boolean } = {},
): string {
  const run: Run =
    options.upper === true ? { kind: 'text', text, upper: true } : { kind: 'text', text };
  return toPlainText({ paragraphs: [{ runs: [run] }] }, options).text;
}

/** Plain text of the raw `doc` and the tables for `mapPlainToPm` / `mapPmToPlain`. */
export function toPlainText(doc: ResolvedDoc, options: NormalizeOptions = {}): PlainText {
  const results = processDoc(doc, options);
  const pmSize = results.length === 0 ? 0 : (results.at(-1)?.contentEnd ?? 0) + 1;
  const plainToPm: number[] = [];
  const pmToPlain: number[] = new Array<number>(pmSize + 1).fill(0);
  let text = '';

  results.forEach((result, index) => {
    if (index > 0) {
      plainToPm.push(results[index - 1]?.contentEnd ?? 0); // the '\n' offset = previous end
      text += '\n';
    }
    const base = text.length;
    plainToPm.push(...result.srcs);
    text += result.text;
    const end = text.length;

    // Each position of this paragraph (opening token .. content end) maps to the first plain
    // character whose source is at or after it, or to the paragraph end.
    let k = result.srcs.length;
    for (let pos = result.contentEnd; pos >= result.start; pos--) {
      while (k > 0 && (result.srcs[k - 1] ?? 0) >= pos) k--;
      pmToPlain[pos] = k < result.srcs.length ? base + k : end;
    }
  });

  plainToPm.push(results.at(-1)?.contentEnd ?? 0);
  pmToPlain[pmSize] = text.length;
  return { text, pmSize, plainToPmTable: plainToPm, pmToPlainTable: pmToPlain };
}

function lookup(table: readonly number[], index: number, what: string): number {
  const value = Number.isInteger(index) ? table[index] : undefined;
  if (value === undefined) throw new RangeError(`${what} ${String(index)} is out of range`);
  return value;
}

/**
 * ProseMirror position of a plain offset. An offset inside a character that normalization
 * expanded (ß → SS) rounds down to that character's position.
 */
export function mapPlainToPm(plain: PlainText, offset: number): number {
  return lookup(plain.plainToPmTable, offset, 'Plain offset');
}

/** Plain offset of a ProseMirror position (positions inside dropped spaces move forward). */
export function mapPmToPlain(plain: PlainText, position: number): number {
  return lookup(plain.pmToPlainTable, position, 'ProseMirror position');
}
