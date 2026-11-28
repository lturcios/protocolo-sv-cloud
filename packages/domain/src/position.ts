/**
 * Position arithmetic for a protocol book (DR-003, DR-006, docs/06 §6.5).
 *
 * Total order: folio ascending, FRENTE before VUELTO, line ascending. Void folios
 * (`Sheet.status = INUTILIZADA`) are never returned and are rejected as input.
 * Running past the last usable line returns `null`; the layout engine decides how to
 * report the missing sheets (virtual folios, `BOOK_OUT_OF_SHEETS`).
 */

export const Side = { FRENTE: 'FRENTE', VUELTO: 'VUELTO' } as const;
export type Side = (typeof Side)[keyof typeof Side];

/** One printed line of the book: folio number, side and 1-based line. */
export interface Position {
  readonly folio: number;
  readonly side: Side;
  readonly line: number;
}

/** What the arithmetic needs to know about a book. */
export interface BookLayout {
  readonly lineCount: Readonly<Record<Side, number>>;
  readonly firstFolio: number;
  readonly lastFolio: number;
  readonly voidFolios: readonly number[];
}

const SIDE_ORDER: Readonly<Record<Side, number>> = { FRENTE: 0, VUELTO: 1 };

const isPositiveInt = (n: number): boolean => Number.isInteger(n) && n >= 1;

function assertValidBook(book: BookLayout): void {
  if (!isPositiveInt(book.firstFolio) || !Number.isInteger(book.lastFolio)) {
    throw new RangeError('Book folios must be positive integers');
  }
  if (book.lastFolio < book.firstFolio) {
    throw new RangeError('Book lastFolio must not be before firstFolio');
  }
  if (!isPositiveInt(book.lineCount.FRENTE) || !isPositiveInt(book.lineCount.VUELTO)) {
    throw new RangeError('Book line counts must be positive integers');
  }
}

const isUsableFolio = (folio: number, book: BookLayout): boolean =>
  folio >= book.firstFolio && folio <= book.lastFolio && !book.voidFolios.includes(folio);

function assertValidPosition(pos: Position, book: BookLayout): void {
  if (!Object.hasOwn(SIDE_ORDER, pos.side)) {
    throw new RangeError(`Unknown side: ${String(pos.side)}`);
  }
  if (!Number.isInteger(pos.folio) || !isUsableFolio(pos.folio, book)) {
    throw new RangeError(`Folio ${String(pos.folio)} is outside the book or void`);
  }
  if (!isPositiveInt(pos.line) || pos.line > book.lineCount[pos.side]) {
    throw new RangeError(`Line ${String(pos.line)} is outside side ${pos.side}`);
  }
}

/** Negative when `a` comes before `b`, positive when after, 0 when equal. */
export function comparePositions(a: Position, b: Position): number {
  if (a.folio !== b.folio) return a.folio - b.folio;
  if (a.side !== b.side) return SIDE_ORDER[a.side] - SIDE_ORDER[b.side];
  return a.line - b.line;
}

function nextUsableFolio(from: number, book: BookLayout): number | null {
  for (let folio = from; folio <= book.lastFolio; folio++) {
    if (!book.voidFolios.includes(folio)) return folio;
  }
  return null;
}

function prevUsableFolio(from: number, book: BookLayout): number | null {
  for (let folio = from; folio >= book.firstFolio; folio--) {
    if (!book.voidFolios.includes(folio)) return folio;
  }
  return null;
}

/** First line of the first usable folio, or `null` when every folio is void. */
export function firstPosition(book: BookLayout): Position | null {
  assertValidBook(book);
  const folio = nextUsableFolio(book.firstFolio, book);
  return folio === null ? null : { folio, side: Side.FRENTE, line: 1 };
}

/** Last line of the last usable folio, or `null` when every folio is void. */
export function lastPosition(book: BookLayout): Position | null {
  assertValidBook(book);
  const folio = prevUsableFolio(book.lastFolio, book);
  return folio === null ? null : { folio, side: Side.VUELTO, line: book.lineCount.VUELTO };
}

/** The line after `pos`, skipping void folios; `null` past the last usable line. */
export function nextPosition(pos: Position, book: BookLayout): Position | null {
  assertValidBook(book);
  assertValidPosition(pos, book);
  if (pos.line < book.lineCount[pos.side]) return { ...pos, line: pos.line + 1 };
  if (pos.side === Side.FRENTE) return { folio: pos.folio, side: Side.VUELTO, line: 1 };
  const folio = nextUsableFolio(pos.folio + 1, book);
  return folio === null ? null : { folio, side: Side.FRENTE, line: 1 };
}

/** The line before `pos`, skipping void folios; `null` before the first usable line. */
export function prevPosition(pos: Position, book: BookLayout): Position | null {
  assertValidBook(book);
  assertValidPosition(pos, book);
  if (pos.line > 1) return { ...pos, line: pos.line - 1 };
  if (pos.side === Side.VUELTO) {
    return { folio: pos.folio, side: Side.FRENTE, line: book.lineCount.FRENTE };
  }
  const folio = prevUsableFolio(pos.folio - 1, book);
  return folio === null ? null : { folio, side: Side.VUELTO, line: book.lineCount.VUELTO };
}

/** Every position from `from` to `to`, both inclusive; empty when `from` is after `to`. */
export function positionsBetween(from: Position, to: Position, book: BookLayout): Position[] {
  assertValidBook(book);
  assertValidPosition(from, book);
  assertValidPosition(to, book);
  const result: Position[] = [];
  let current: Position | null = from;
  while (current !== null && comparePositions(current, to) <= 0) {
    result.push(current);
    current = nextPosition(current, book);
  }
  return result;
}
