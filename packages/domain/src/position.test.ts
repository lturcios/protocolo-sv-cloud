import { describe, expect, it } from 'vitest';
import {
  comparePositions,
  firstPosition,
  lastPosition,
  nextPosition,
  positionsBetween,
  prevPosition,
  Side,
  type BookLayout,
  type Position,
} from './index.js';

const LINES = 30;
const book: BookLayout = {
  lineCount: { FRENTE: LINES, VUELTO: LINES },
  firstFolio: 1,
  lastFolio: 10,
  voidFolios: [4],
};

const pos = (folio: number, side: Side, line: number): Position => ({ folio, side, line });

describe('Side', () => {
  it('exposes FRENTE and VUELTO as string values', () => {
    expect(Side.FRENTE).toBe('FRENTE');
    expect(Side.VUELTO).toBe('VUELTO');
  });
});

describe('comparePositions', () => {
  it('orders by folio first', () => {
    expect(comparePositions(pos(1, 'VUELTO', 30), pos(2, 'FRENTE', 1))).toBeLessThan(0);
    expect(comparePositions(pos(2, 'FRENTE', 1), pos(1, 'VUELTO', 30))).toBeGreaterThan(0);
  });

  it('puts FRENTE before VUELTO within a folio', () => {
    expect(comparePositions(pos(3, 'FRENTE', 30), pos(3, 'VUELTO', 1))).toBeLessThan(0);
  });

  it('orders by line within a side and returns 0 for equal positions', () => {
    expect(comparePositions(pos(3, 'FRENTE', 2), pos(3, 'FRENTE', 5))).toBeLessThan(0);
    expect(comparePositions(pos(3, 'FRENTE', 5), pos(3, 'FRENTE', 5))).toBe(0);
  });
});

describe('nextPosition', () => {
  it('advances to the next line on the same side', () => {
    expect(nextPosition(pos(1, 'FRENTE', 7), book)).toEqual(pos(1, 'FRENTE', 8));
  });

  it('S1: moves from the last FRENTE line to VUELTO line 1 of the same folio', () => {
    expect(nextPosition({ folio: 1, side: 'FRENTE', line: LINES }, book)).toEqual({
      folio: 1,
      side: 'VUELTO',
      line: 1,
    });
  });

  it('S2: skips a void folio after the last VUELTO line', () => {
    expect(nextPosition({ folio: 3, side: 'VUELTO', line: LINES }, book)).toEqual({
      folio: 5,
      side: 'FRENTE',
      line: 1,
    });
  });

  it('S3: returns null after the last line of the last folio', () => {
    expect(nextPosition(pos(10, 'VUELTO', LINES), book)).toBeNull();
  });

  it('returns null when every remaining folio is void', () => {
    const tail: BookLayout = { ...book, voidFolios: [9, 10] };
    expect(nextPosition(pos(8, 'VUELTO', LINES), tail)).toBeNull();
  });

  it('uses the line count of each side', () => {
    const uneven: BookLayout = { ...book, lineCount: { FRENTE: 30, VUELTO: 32 } };
    expect(nextPosition(pos(1, 'VUELTO', 30), uneven)).toEqual(pos(1, 'VUELTO', 31));
    expect(nextPosition(pos(1, 'VUELTO', 32), uneven)).toEqual(pos(2, 'FRENTE', 1));
  });
});

describe('prevPosition', () => {
  it('goes back one line on the same side', () => {
    expect(prevPosition(pos(2, 'VUELTO', 5), book)).toEqual(pos(2, 'VUELTO', 4));
  });

  it('moves from VUELTO line 1 to the last FRENTE line of the same folio', () => {
    expect(prevPosition(pos(2, 'VUELTO', 1), book)).toEqual(pos(2, 'FRENTE', LINES));
  });

  it('skips a void folio going backwards', () => {
    expect(prevPosition(pos(5, 'FRENTE', 1), book)).toEqual(pos(3, 'VUELTO', LINES));
  });

  it('returns null before the first line of the first folio', () => {
    expect(prevPosition(pos(1, 'FRENTE', 1), book)).toBeNull();
  });
});

describe('firstPosition / lastPosition', () => {
  it('return the first and last usable lines of the book', () => {
    expect(firstPosition(book)).toEqual(pos(1, 'FRENTE', 1));
    expect(lastPosition(book)).toEqual(pos(10, 'VUELTO', LINES));
  });

  it('skip void folios at either end', () => {
    const edges: BookLayout = { ...book, voidFolios: [1, 10] };
    expect(firstPosition(edges)).toEqual(pos(2, 'FRENTE', 1));
    expect(lastPosition(edges)).toEqual(pos(9, 'VUELTO', LINES));
  });

  it('return null when every folio is void', () => {
    const allVoid: BookLayout = { ...book, firstFolio: 4, lastFolio: 5, voidFolios: [4, 5] };
    expect(firstPosition(allVoid)).toBeNull();
    expect(lastPosition(allVoid)).toBeNull();
  });
});

describe('positionsBetween', () => {
  it('lists every position from start to end inclusive', () => {
    expect(positionsBetween(pos(1, 'FRENTE', 29), pos(1, 'VUELTO', 2), book)).toEqual([
      pos(1, 'FRENTE', 29),
      pos(1, 'FRENTE', 30),
      pos(1, 'VUELTO', 1),
      pos(1, 'VUELTO', 2),
    ]);
  });

  it('skips void folios', () => {
    const range = positionsBetween(pos(3, 'VUELTO', 30), pos(5, 'FRENTE', 1), book);
    expect(range).toEqual([pos(3, 'VUELTO', 30), pos(5, 'FRENTE', 1)]);
  });

  it('returns a single position when start equals end', () => {
    expect(positionsBetween(pos(2, 'FRENTE', 3), pos(2, 'FRENTE', 3), book)).toEqual([
      pos(2, 'FRENTE', 3),
    ]);
  });

  it('returns an empty list when start is after end', () => {
    expect(positionsBetween(pos(2, 'FRENTE', 3), pos(1, 'FRENTE', 3), book)).toEqual([]);
  });
});

describe('invalid input', () => {
  it.each([
    ['a void folio', pos(4, 'FRENTE', 1)],
    ['a folio before the book', pos(0, 'FRENTE', 1)],
    ['a folio after the book', pos(11, 'FRENTE', 1)],
    ['line 0', pos(1, 'FRENTE', 0)],
    ['a line beyond the side', pos(1, 'VUELTO', LINES + 1)],
    ['a fractional line', pos(1, 'FRENTE', 1.5)],
    ['an unknown side', { folio: 1, side: 'LADO' as Side, line: 1 }],
  ])('rejects %s with RangeError', (_label, bad) => {
    expect(() => nextPosition(bad, book)).toThrow(RangeError);
    expect(() => prevPosition(bad, book)).toThrow(RangeError);
    expect(() => positionsBetween(bad, pos(10, 'VUELTO', 1), book)).toThrow(RangeError);
    expect(() => positionsBetween(pos(1, 'FRENTE', 1), bad, book)).toThrow(RangeError);
  });

  it.each([
    ['lastFolio before firstFolio', { ...book, firstFolio: 5, lastFolio: 4 }],
    ['firstFolio below 1', { ...book, firstFolio: 0 }],
    ['a zero line count', { ...book, lineCount: { FRENTE: 0, VUELTO: 30 } }],
    ['a fractional line count', { ...book, lineCount: { FRENTE: 30, VUELTO: 29.5 } }],
  ])('rejects a book with %s', (_label, badBook) => {
    expect(() => firstPosition(badBook)).toThrow(RangeError);
    expect(() => nextPosition(pos(5, 'FRENTE', 1), badBook)).toThrow(RangeError);
  });
});
