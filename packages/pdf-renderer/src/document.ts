/**
 * Document mode (E04-T07, skill psv-pdf-print §Modos): free documents on letter paper, such as
 * quotes (FR-CALC-03, docs/09 §Presupuesto PDF), the book index and closing reasons
 * (FR-IDX-01/02). Not protocol paper: no sheet profile, no printer correction.
 *
 * Every text is broken into lines by the layout engine (`breakParagraph` + `positionLine`,
 * aligned LEFT or CENTER, with no blank fill), so the renderer still decides no breaks or word
 * positions on its own. `planDocument` gives the plain drawing plan in millimetres (pages of
 * texts and rules) that `drawPlan` executes, as in the other modes.
 */
import type { TypographyFamily } from '@psv/fonts';
import {
  breakParagraph,
  fontIdFor,
  positionLine,
  PT_TO_MM,
  tokenizeDoc,
  type LaidOutWord,
} from '@psv/layout-engine';
import { LETTER } from './pdf.js';
import {
  createFontKit,
  wordOps,
  type DrawOp,
  type FontBytes,
  type FontKit,
  type ProtocolPlan,
} from './protocol.js';

/** Page margin of free documents on every edge. */
export const DOCUMENT_MARGIN_MM = 25; // not-legal: page margin of free documents (E04-T07 card)

export interface DocumentColumn {
  readonly title: string;
  /** Relative width (default 1): the usable width is shared in proportion to the weights. */
  readonly weight?: number;
  readonly align?: 'LEFT' | 'RIGHT';
}

export type DocumentBlock =
  /** Bold, centred title. */
  | { readonly kind: 'heading'; readonly text: string }
  | { readonly kind: 'paragraph'; readonly text: string; readonly bold?: boolean }
  /** Simple table: the bold row of titles repeats at the top of every page it spans. */
  | {
      readonly kind: 'table';
      readonly columns: readonly DocumentColumn[];
      readonly rows: readonly (readonly string[])[];
    };

export interface DocumentInput {
  readonly fonts: FontBytes;
  /** Default SERIF. */
  readonly family?: TypographyFamily;
  /** Default 11 pt. */
  readonly sizePt?: number;
  /** Lines at the top of every page (the notary's data), the first one in bold, then a rule. */
  readonly header?: readonly string[];
  readonly blocks?: readonly DocumentBlock[];
  /** Footer text of each page; `false` for none. Default "Página n de N". */
  readonly pageLabel?: ((page: number, total: number) => string) | false;
}

const DEFAULT_SIZE_PT = 11;
/** Line box height, as a multiple of the font size. */
const LINE_SPACING = 1.4;
/** Baseline inside the line box, from its top, as a fraction of the box. */
const BASELINE = 0.75;
/** Space after a heading, a paragraph or a table, in lines. */
const BLOCK_GAP = 0.5;
const CELL_PADDING_MM = 1.5;
const RULE_MM = 0.3;
const THIN_RULE_MM = 0.15;
const THIN_RULE_GRAY = 0.6;
const EPSILON = 1e-9;

const defaultPageLabel = (page: number, total: number) =>
  `Página ${String(page)} de ${String(total)}`;

type Align = 'LEFT' | 'CENTER' | 'RIGHT';
type PlacedLine = readonly LaidOutWord[];

/** Breaks `text` between x0 and x1 with the engine (LEFT or CENTER, no fill; RIGHT is shifted). */
function wrap(
  kit: FontKit,
  family: TypographyFamily,
  sizePt: number,
  text: string,
  bold: boolean,
  [x0, x1]: readonly [number, number],
  align: Align,
): PlacedLine[] {
  const paragraph = tokenizeDoc({ paragraphs: [{ runs: [{ kind: 'text', text, bold }] }] })
    .paragraphs[0];
  if (paragraph === undefined || paragraph.items.length === 0) return [];
  // Both weights: a space between words may be measured in either style.
  kit.load(fontIdFor(family, false, false));
  kit.load(fontIdFor(family, true, false));
  const broken = breakParagraph(paragraph, {
    measurer: kit.measurer,
    family,
    sizePt,
    usableWidthMm: x1 - x0,
    hyphenation: 'FORCED_ONLY',
  });
  return broken.lines.map((line) => {
    const placed = positionLine(line, {
      unitsPerEm: broken.unitsPerEm,
      sizePt,
      xStartMm: x0,
      xEndMm: x1,
      align: align === 'CENTER' ? 'CENTER' : 'LEFT',
      maxWordGapRatio: 1,
      blankFill: 'NONE',
      fillerMinMm: 0,
    });
    const shift = align === 'RIGHT' ? x1 - placed.contentEndMm : 0;
    if (shift === 0) return placed.words;
    return placed.words.map((word) => ({
      ...word,
      xMm: word.xMm + shift,
      ...(word.segments === undefined
        ? {}
        : { segments: word.segments.map((s) => ({ ...s, xMm: s.xMm + shift })) }),
    }));
  });
}

/** The drawing plan of a letter document: one entry per page, numbered from 1. */
export function planDocument(input: DocumentInput): ProtocolPlan {
  const family = input.family ?? 'SERIF';
  const sizePt = input.sizePt ?? DEFAULT_SIZE_PT;
  if (!Number.isFinite(sizePt) || sizePt <= 0) throw new RangeError('sizePt must be positive');
  const kit = createFontKit(input.fonts);
  const lineMm = sizePt * PT_TO_MM * LINE_SPACING;
  const left = DOCUMENT_MARGIN_MM;
  const right = LETTER.widthMm - DOCUMENT_MARGIN_MM;
  const text = (value: string, bold: boolean, span: readonly [number, number], align: Align) =>
    wrap(kit, family, sizePt, value, bold, span, align);

  const header = (input.header ?? []).flatMap((line, i) =>
    text(line, i === 0, [left, right], 'LEFT'),
  );
  const bodyTop = DOCUMENT_MARGIN_MM + (header.length > 0 ? (header.length + 1) * lineMm : 0);
  const pageLabel = input.pageLabel === undefined ? defaultPageLabel : input.pageLabel;
  const bodyBottom = LETTER.heightMm - DOCUMENT_MARGIN_MM - (pageLabel === false ? 0 : lineMm);

  const pages: DrawOp[][] = [];
  let ops: DrawOp[] = [];
  let y = bodyTop;
  const newPage = () => {
    ops = [];
    pages.push(ops);
    y = bodyTop;
  };
  newPage();

  const rule = (x0: number, x1: number, thin: boolean) => {
    ops.push({
      kind: 'line',
      x1Mm: x0,
      y1Mm: y,
      x2Mm: x1,
      y2Mm: y,
      thicknessMm: thin ? THIN_RULE_MM : RULE_MM,
      ...(thin ? { gray: THIN_RULE_GRAY } : {}),
    });
  };
  const flow = (lines: readonly PlacedLine[]) => {
    for (const words of lines) {
      if (y + lineMm > bodyBottom + EPSILON) newPage();
      ops.push(...wordOps(words, y + BASELINE * lineMm, kit));
      y += lineMm;
    }
  };

  function table(block: Extract<DocumentBlock, { kind: 'table' }>) {
    const { columns, rows } = block;
    if (columns.length === 0) throw new RangeError('A table needs at least one column');
    const weights = columns.map((column) => column.weight ?? 1);
    if (weights.some((w) => !Number.isFinite(w) || w <= 0)) {
      throw new RangeError('Column weights must be positive');
    }
    const total = weights.reduce((sum, w) => sum + w, 0);
    const edges = [left];
    for (const w of weights) edges.push((edges.at(-1) ?? left) + ((right - left) * w) / total);
    edges[edges.length - 1] = right;

    const cells = (row: readonly string[], bold: boolean) =>
      row.map((value, i) =>
        text(
          value,
          bold,
          [(edges[i] ?? left) + CELL_PADDING_MM, (edges[i + 1] ?? right) - CELL_PADDING_MM],
          columns[i]?.align ?? 'LEFT',
        ),
      );
    const heightOf = (row: readonly PlacedLine[][]) =>
      Math.max(1, ...row.map((lines) => lines.length)) * lineMm + 2 * CELL_PADDING_MM;
    const draw = (row: readonly PlacedLine[][]) => {
      for (const lines of row) {
        lines.forEach((words, j) => {
          const baseline = y + CELL_PADDING_MM + (j + BASELINE) * lineMm;
          ops.push(...wordOps(words, baseline, kit));
        });
      }
      y += heightOf(row);
    };

    const titles = cells(
      columns.map((column) => column.title),
      true,
    );
    const titlesHeight = heightOf(titles);
    const drawTitles = () => {
      rule(left, right, false);
      draw(titles);
      rule(left, right, false);
    };
    const bodies = rows.map((row) => {
      if (row.length !== columns.length) {
        throw new RangeError(
          `A table row has ${String(row.length)} cells for ${String(columns.length)} columns`,
        );
      }
      return cells(row, false);
    });
    const firstHeight = bodies[0] === undefined ? 0 : heightOf(bodies[0]);
    if (y + titlesHeight + firstHeight > bodyBottom + EPSILON) newPage();
    drawTitles();
    bodies.forEach((row, index) => {
      const height = heightOf(row);
      if (y + height > bodyBottom + EPSILON) {
        if (bodyTop + titlesHeight + height > bodyBottom + EPSILON) {
          throw new RangeError(`Table row ${String(index + 1)} does not fit on one page`);
        }
        newPage();
        drawTitles();
      }
      draw(row);
      rule(left, right, index < bodies.length - 1);
    });
  }

  for (const block of input.blocks ?? []) {
    if (block.kind === 'table') table(block);
    else if (block.kind === 'heading') flow(text(block.text, true, [left, right], 'CENTER'));
    else flow(text(block.text, block.bold === true, [left, right], 'LEFT'));
    y += BLOCK_GAP * lineMm;
  }

  // Header and footer, now that the number of pages is known.
  return {
    pages: pages.map((body, i) => {
      const page: DrawOp[] = [];
      header.forEach((words, j) => {
        page.push(...wordOps(words, DOCUMENT_MARGIN_MM + (j + BASELINE) * lineMm, kit));
      });
      if (header.length > 0) {
        const ruleY = DOCUMENT_MARGIN_MM + (header.length + BLOCK_GAP) * lineMm;
        page.push({
          kind: 'line',
          x1Mm: left,
          y1Mm: ruleY,
          x2Mm: right,
          y2Mm: ruleY,
          thicknessMm: RULE_MM,
        });
      }
      page.push(...body);
      if (pageLabel !== false) {
        const footer = text(pageLabel(i + 1, pages.length), false, [left, right], 'CENTER');
        footer.forEach((words, j) => {
          page.push(...wordOps(words, bodyBottom + (j + BASELINE) * lineMm, kit));
        });
      }
      return { folio: i + 1, side: 'FRENTE' as const, ops: page };
    }),
  };
}
