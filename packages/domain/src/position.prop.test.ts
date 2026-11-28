import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  comparePositions,
  firstPosition,
  lastPosition,
  nextPosition,
  positionsBetween,
  prevPosition,
  type BookLayout,
  type Position,
} from './index.js';

const params = { numRuns: 500, seed: Number(process.env.FC_SEED ?? 42) };

// Small books keep positionsBetween(first, last) cheap while still covering void runs at the
// edges and in the middle.
const bookArb: fc.Arbitrary<BookLayout> = fc
  .record({
    frente: fc.integer({ min: 1, max: 12 }),
    vuelto: fc.integer({ min: 1, max: 12 }),
    firstFolio: fc.integer({ min: 1, max: 40 }),
    span: fc.integer({ min: 0, max: 8 }),
  })
  .chain(({ frente, vuelto, firstFolio, span }) => {
    const lastFolio = firstFolio + span;
    const folios = Array.from({ length: span + 1 }, (_, i) => firstFolio + i);
    return fc.subarray(folios).map((voidFolios): BookLayout => ({
      lineCount: { FRENTE: frente, VUELTO: vuelto },
      firstFolio,
      lastFolio,
      voidFolios,
    }));
  })
  .filter((book) => book.voidFolios.length <= book.lastFolio - book.firstFolio);

const positionIn = (book: BookLayout): fc.Arbitrary<Position> => {
  const usable: number[] = [];
  for (let f = book.firstFolio; f <= book.lastFolio; f++) {
    if (!book.voidFolios.includes(f)) usable.push(f);
  }
  return fc
    .record({ folio: fc.constantFrom(...usable), side: fc.constantFrom('FRENTE', 'VUELTO') })
    .chain(({ folio, side }) =>
      fc
        .integer({ min: 1, max: book.lineCount[side] })
        .map((line): Position => ({ folio, side, line })),
    );
};

const bookWithPosition = bookArb.chain((book) => positionIn(book).map((p) => ({ book, p })));
const bookWithTwo = bookArb.chain((book) =>
  fc
    .tuple(positionIn(book), positionIn(book), positionIn(book))
    .map(([a, b, c]) => ({ book, a, b, c })),
);

const usableLineCount = (book: BookLayout): number => {
  let usableFolios = 0;
  for (let f = book.firstFolio; f <= book.lastFolio; f++) {
    if (!book.voidFolios.includes(f)) usableFolios++;
  }
  return usableFolios * (book.lineCount.FRENTE + book.lineCount.VUELTO);
};

describe('position properties (fast-check, 500 runs)', () => {
  it('prev(next(p)) = p', () => {
    fc.assert(
      fc.property(bookWithPosition, ({ book, p }) => {
        const next = nextPosition(p, book);
        if (next === null) return;
        expect(prevPosition(next, book)).toEqual(p);
      }),
      params,
    );
  });

  it('next(prev(p)) = p', () => {
    fc.assert(
      fc.property(bookWithPosition, ({ book, p }) => {
        const prev = prevPosition(p, book);
        if (prev === null) return;
        expect(nextPosition(prev, book)).toEqual(p);
      }),
      params,
    );
  });

  it('next is strictly after p and never lands on a void folio', () => {
    fc.assert(
      fc.property(bookWithPosition, ({ book, p }) => {
        const next = nextPosition(p, book);
        if (next === null) {
          expect(p).toEqual(lastPosition(book));
          return;
        }
        expect(comparePositions(p, next)).toBeLessThan(0);
        expect(book.voidFolios).not.toContain(next.folio);
      }),
      params,
    );
  });

  it('comparePositions is a total order (antisymmetric, transitive, reflexive)', () => {
    fc.assert(
      fc.property(bookWithTwo, ({ a, b, c }) => {
        expect(comparePositions(a, a)).toBe(0);
        // Sum instead of negation: -Math.sign(0) is -0, which toBe (Object.is) rejects.
        expect(Math.sign(comparePositions(a, b)) + Math.sign(comparePositions(b, a))).toBe(0);
        if (comparePositions(a, b) === 0) expect(a).toEqual(b);
        if (comparePositions(a, b) <= 0 && comparePositions(b, c) <= 0) {
          expect(comparePositions(a, c)).toBeLessThanOrEqual(0);
        }
      }),
      params,
    );
  });

  it('positionsBetween(first, last) walks every usable line in strict order', () => {
    fc.assert(
      fc.property(bookArb, (book) => {
        const first = firstPosition(book);
        const last = lastPosition(book);
        if (first === null || last === null) throw new Error('generator produced an all-void book');
        const all = positionsBetween(first, last, book);
        expect(all).toHaveLength(usableLineCount(book));
        for (let i = 1; i < all.length; i++) {
          const prev = all[i - 1];
          const curr = all[i];
          if (prev === undefined || curr === undefined) throw new Error('unreachable');
          expect(nextPosition(prev, book)).toEqual(curr);
        }
        expect(all.some((p) => book.voidFolios.includes(p.folio))).toBe(false);
      }),
      params,
    );
  });
});
