/**
 * Side and folio flow (spec 06 §4, §6.5; DR-003, DR-006): gives each laid-out line its place in
 * the book (folio, side, line) and its coordinates.
 *
 * Real positions come from `nextPosition` of @psv/domain, which already skips void folios
 * (`INUTILIZADA`) and returns `null` past the last usable line. From there the engine keeps
 * counting on virtual folios `lastFolio + 1, + 2, …` (same line counts, no void folios), marks
 * those slots `virtual: true` and reports BOOK_OUT_OF_SHEETS with how many lines are missing, so
 * the interface can show the sheets that are needed.
 */
import { nextPosition, type BookLayout, type Position, type Side } from '@psv/domain';
import { round4 } from './canonical.js';

/** One side of the sheet (spec 06 §4). */
export interface SideGeometry {
  /** Usable lines. */
  readonly lineCount: number;
  /** Y of the baseline of line 1, from the top edge. */
  readonly firstBaselineMm: number;
  /** Distance between baselines. */
  readonly linePitchMm: number;
  /** X where the text starts. */
  readonly marginLeftMm: number;
  /** Distance from the right edge where the text ends. */
  readonly marginRightMm: number;
  /** Optional exact baselines for paper with an uneven pitch (length = lineCount). */
  readonly baselinesMm?: readonly number[];
}

export interface SheetGeometry {
  readonly widthMm: number;
  readonly heightMm: number;
  readonly sides: Readonly<Record<Side, SideGeometry>>;
}

/** The book as the engine sees it (`LayoutInput.book`, spec 06 §2). */
export interface FlowBook {
  readonly firstFolio: number;
  readonly lastFolio: number;
  readonly voidFolios: readonly number[];
}

export interface LineSlot {
  readonly folio: number;
  readonly side: Side;
  readonly lineNo: number;
  /** Baseline from the top edge of the sheet. */
  readonly yMm: number;
  readonly xStartMm: number;
  readonly xEndMm: number;
  /** Only on lines past the end of the book (no paper for them yet). */
  readonly virtual?: true;
}

export interface BookOutOfSheetsWarning {
  readonly code: 'BOOK_OUT_OF_SHEETS';
  readonly neededLines: number;
}

export interface FlowResult {
  readonly slots: readonly LineSlot[];
  /** Last line used, or `null` when no line was placed. */
  readonly end: Position | null;
  /** First free line after the text (a virtual position when the book is full). */
  readonly next: Position;
  readonly nextIsVirtual: boolean;
  /** Real sides that received text, in order (virtual sides are not printable). */
  readonly sidesUsed: readonly { readonly folio: number; readonly side: Side }[];
  /** Lines placed on virtual folios. */
  readonly missingLines: number;
  readonly warnings: readonly BookOutOfSheetsWarning[];
}

export interface FlowOptions {
  readonly start: Position;
  readonly book: FlowBook;
  readonly sheet: SheetGeometry;
}

/** `yMm(line) = baselinesMm?.[line-1] ?? firstBaselineMm + (line-1) * linePitchMm` (spec 06 §4). */
function baselineMm(side: SideGeometry, line: number): number {
  const exact = side.baselinesMm?.[line - 1];
  return round4(exact ?? side.firstBaselineMm + (line - 1) * side.linePitchMm);
}

function assertSides(sheet: SheetGeometry): void {
  for (const [name, side] of Object.entries(sheet.sides)) {
    if (side.baselinesMm !== undefined && side.baselinesMm.length !== side.lineCount) {
      throw new RangeError(
        `baselinesMm of ${name} must have lineCount (${String(side.lineCount)}) values`,
      );
    }
  }
}

/** The line after `pos` with no book limits: the flow on virtual folios. */
function virtualNext(pos: Position, lineCount: Readonly<Record<Side, number>>): Position {
  if (pos.line < lineCount[pos.side]) return { ...pos, line: pos.line + 1 };
  if (pos.side === 'FRENTE') return { folio: pos.folio, side: 'VUELTO', line: 1 };
  return { folio: pos.folio + 1, side: 'FRENTE', line: 1 };
}

/** Places `count` lines from `start` (spec 06 §6.5). */
export function placeLines(count: number, options: FlowOptions): FlowResult {
  const { start, book, sheet } = options;
  if (!Number.isInteger(count) || count < 0)
    throw new RangeError('Line count must be an integer ≥ 0');
  assertSides(sheet);
  const lineCount = { FRENTE: sheet.sides.FRENTE.lineCount, VUELTO: sheet.sides.VUELTO.lineCount };
  const layoutBook: BookLayout = { ...book, lineCount };
  // Validates the book and that `start` is a usable line (RangeError otherwise).
  const afterStart = nextPosition(start, layoutBook);

  const slots: LineSlot[] = [];
  let current = start;
  let virtual = false;
  for (let i = 0; i < count; i++) {
    const side = sheet.sides[current.side];
    const slot: LineSlot = {
      folio: current.folio,
      side: current.side,
      lineNo: current.line,
      yMm: baselineMm(side, current.line),
      xStartMm: round4(side.marginLeftMm),
      xEndMm: round4(sheet.widthMm - side.marginRightMm),
    };
    slots.push(virtual ? { ...slot, virtual: true } : slot);
    ({ position: current, virtual } = advance(current, virtual, i === 0 ? afterStart : undefined));
  }

  const end = slots.length === 0 ? null : toPosition(slots.at(-1));
  const missingLines = slots.filter((slot) => slot.virtual === true).length;
  return {
    slots,
    end,
    next: current,
    nextIsVirtual: virtual,
    sidesUsed: sidesOf(slots),
    missingLines,
    warnings: missingLines > 0 ? [{ code: 'BOOK_OUT_OF_SHEETS', neededLines: missingLines }] : [],
  };

  function advance(
    pos: Position,
    isVirtual: boolean,
    precomputed: Position | null | undefined,
  ): { position: Position; virtual: boolean } {
    if (isVirtual) return { position: virtualNext(pos, lineCount), virtual: true };
    const next = precomputed === undefined ? nextPosition(pos, layoutBook) : precomputed;
    if (next !== null) return { position: next, virtual: false };
    return { position: { folio: book.lastFolio + 1, side: 'FRENTE', line: 1 }, virtual: true };
  }
}

function toPosition(slot: LineSlot | undefined): Position | null {
  return slot === undefined ? null : { folio: slot.folio, side: slot.side, line: slot.lineNo };
}

function sidesOf(slots: readonly LineSlot[]): { folio: number; side: Side }[] {
  const sides: { folio: number; side: Side }[] = [];
  for (const slot of slots) {
    const last = sides.at(-1);
    if (slot.virtual === true || (last?.folio === slot.folio && last.side === slot.side)) continue;
    sides.push({ folio: slot.folio, side: slot.side });
  }
  return sides;
}
