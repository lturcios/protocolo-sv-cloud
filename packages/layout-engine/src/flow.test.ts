import { nextPosition, type BookLayout } from '@psv/domain';
import fc from 'fast-check';
import { describe, expect, inject, it } from 'vitest';
import { createLineFlow, placeLines, round4, type FlowBook, type SheetGeometry } from './index.js';

const sheet = (overrides: { frenteLines?: number; vueltoLines?: number } = {}): SheetGeometry => ({
  widthMm: 216,
  heightMm: 330,
  sides: {
    FRENTE: {
      lineCount: overrides.frenteLines ?? 30,
      firstBaselineMm: 30,
      linePitchMm: 9.2,
      marginLeftMm: 35,
      marginRightMm: 20,
    },
    VUELTO: {
      lineCount: overrides.vueltoLines ?? 32,
      firstBaselineMm: 25.5,
      linePitchMm: 9.1,
      marginLeftMm: 20,
      marginRightMm: 35,
    },
  },
});

const book = (overrides: Partial<FlowBook> = {}): FlowBook => ({
  firstFolio: 1,
  lastFolio: 25,
  voidFolios: [],
  ...overrides,
});

describe('placeLines (E03-T08, spec 06 §4, §6.5)', () => {
  it('S26: from {2, VUELTO, lineCount-1}, 3 lines → 2 on VUELTO and 1 on FRENTE of folio 3', () => {
    const geometry = sheet();
    const result = placeLines(3, {
      start: { folio: 2, side: 'VUELTO', line: 31 },
      book: book(),
      sheet: geometry,
    });
    expect(result.slots.map(({ folio, side, lineNo }) => [folio, side, lineNo])).toEqual([
      [2, 'VUELTO', 31],
      [2, 'VUELTO', 32],
      [3, 'FRENTE', 1],
    ]);
    expect(result.end).toEqual({ folio: 3, side: 'FRENTE', line: 1 });
    expect(result.next).toEqual({ folio: 3, side: 'FRENTE', line: 2 });
    expect(result.sidesUsed).toEqual([
      { folio: 2, side: 'VUELTO' },
      { folio: 3, side: 'FRENTE' },
    ]);
    expect(result.missingLines).toBe(0);
  });

  it('gives each slot the Y of its baseline and the X limits of its side', () => {
    const result = placeLines(3, {
      start: { folio: 2, side: 'VUELTO', line: 31 },
      book: book(),
      sheet: sheet(),
    });
    const [v31, v32, f1] = result.slots;
    expect(v31).toMatchObject({ yMm: round4(25.5 + 30 * 9.1), xStartMm: 20, xEndMm: 216 - 35 });
    expect(v32?.yMm).toBe(round4(25.5 + 31 * 9.1));
    expect(f1).toMatchObject({ yMm: 30, xStartMm: 35, xEndMm: 216 - 20 });
    expect(result.slots.every((slot) => slot.virtual === undefined)).toBe(true);
  });

  it('S27: a void folio never appears; the text jumps to the next usable folio', () => {
    const result = placeLines(4, {
      start: { folio: 2, side: 'VUELTO', line: 31 },
      book: book({ voidFolios: [3, 4] }),
      sheet: sheet(),
    });
    expect(result.slots.map(({ folio, side, lineNo }) => [folio, side, lineNo])).toEqual([
      [2, 'VUELTO', 31],
      [2, 'VUELTO', 32],
      [5, 'FRENTE', 1],
      [5, 'FRENTE', 2],
    ]);
  });

  it('S28: running out of sheets → BOOK_OUT_OF_SHEETS with the missing lines, virtual slots', () => {
    const geometry = sheet({ frenteLines: 2, vueltoLines: 2 });
    const result = placeLines(7, {
      start: { folio: 25, side: 'FRENTE', line: 2 },
      book: book({ lastFolio: 25 }),
      sheet: geometry,
    });
    // Real: 25F2, 25V1, 25V2; then 4 virtual lines on folios 26 and 27.
    expect(
      result.slots.map(({ folio, side, lineNo, virtual }) => [
        folio,
        side,
        lineNo,
        virtual === true,
      ]),
    ).toEqual([
      [25, 'FRENTE', 2, false],
      [25, 'VUELTO', 1, false],
      [25, 'VUELTO', 2, false],
      [26, 'FRENTE', 1, true],
      [26, 'FRENTE', 2, true],
      [26, 'VUELTO', 1, true],
      [26, 'VUELTO', 2, true],
    ]);
    expect(result.missingLines).toBe(4);
    expect(result.warnings).toEqual([{ code: 'BOOK_OUT_OF_SHEETS', neededLines: 4 }]);
    expect(result.sidesUsed).toEqual([
      { folio: 25, side: 'FRENTE' },
      { folio: 25, side: 'VUELTO' },
    ]);
    expect(result.end).toEqual({ folio: 26, side: 'VUELTO', line: 2 });
    expect(result.next).toEqual({ folio: 27, side: 'FRENTE', line: 1 });
  });

  it('virtual folios start right after lastFolio even when the last folios are void', () => {
    const result = placeLines(2, {
      start: { folio: 23, side: 'VUELTO', line: 2 },
      book: book({ lastFolio: 25, voidFolios: [24, 25] }),
      sheet: sheet({ frenteLines: 2, vueltoLines: 2 }),
    });
    expect(
      result.slots.map(({ folio, side, lineNo, virtual }) => [
        folio,
        side,
        lineNo,
        virtual === true,
      ]),
    ).toEqual([
      [23, 'VUELTO', 2, false],
      [26, 'FRENTE', 1, true],
    ]);
  });

  it('a book that ends exactly at the last line has no warning; next is virtual', () => {
    const result = placeLines(2, {
      start: { folio: 25, side: 'VUELTO', line: 31 },
      book: book(),
      sheet: sheet(),
    });
    expect(result.warnings).toEqual([]);
    expect(result.missingLines).toBe(0);
    expect(result.next).toEqual({ folio: 26, side: 'FRENTE', line: 1 });
    expect(result.nextIsVirtual).toBe(true);
  });

  it('S29: with baselinesMm the Y uses those exact values', () => {
    const geometry = sheet({ frenteLines: 3 });
    const baselines = [31.25, 40.5, 49.8125];
    const withBaselines: SheetGeometry = {
      ...geometry,
      sides: { ...geometry.sides, FRENTE: { ...geometry.sides.FRENTE, baselinesMm: baselines } },
    };
    const result = placeLines(3, {
      start: { folio: 1, side: 'FRENTE', line: 1 },
      book: book(),
      sheet: withBaselines,
    });
    expect(result.slots.map((slot) => slot.yMm)).toEqual(baselines);
  });

  it('rejects baselinesMm whose length is not lineCount', () => {
    const geometry = sheet({ frenteLines: 3 });
    const bad: SheetGeometry = {
      ...geometry,
      sides: { ...geometry.sides, FRENTE: { ...geometry.sides.FRENTE, baselinesMm: [30, 40] } },
    };
    expect(() =>
      placeLines(1, { start: { folio: 1, side: 'FRENTE', line: 1 }, book: book(), sheet: bad }),
    ).toThrow(RangeError);
  });

  it('rejects a start on a void folio or outside the book, and a negative count', () => {
    const options = { book: book({ voidFolios: [4] }), sheet: sheet() };
    expect(() =>
      placeLines(1, { ...options, start: { folio: 4, side: 'FRENTE', line: 1 } }),
    ).toThrow(RangeError);
    expect(() =>
      placeLines(1, { ...options, start: { folio: 2, side: 'FRENTE', line: 31 } }),
    ).toThrow(RangeError);
    expect(() =>
      placeLines(-1, { ...options, start: { folio: 2, side: 'FRENTE', line: 1 } }),
    ).toThrow(RangeError);
  });

  it('createLineFlow builds slots on demand and rejects a bad index or count', () => {
    const flow = createLineFlow({
      start: { folio: 1, side: 'FRENTE', line: 30 },
      book: book(),
      sheet: sheet(),
    });
    expect(flow.slot(1)).toMatchObject({ folio: 1, side: 'VUELTO', lineNo: 1 });
    expect(flow.slot(0)).toMatchObject({ folio: 1, side: 'FRENTE', lineNo: 30 });
    expect(() => flow.slot(-1)).toThrow(RangeError);
    expect(() => flow.result(1.5)).toThrow(RangeError);
  });

  it('zero lines: no slots, end null, next = start', () => {
    const start = { folio: 2, side: 'FRENTE', line: 5 } as const;
    const result = placeLines(0, { start, book: book(), sheet: sheet() });
    expect(result).toMatchObject({
      slots: [],
      end: null,
      next: start,
      missingLines: 0,
      sidesUsed: [],
    });
  });
});

describe('flow: properties (spec 06 §7.4, §7.8)', () => {
  const caseArb = fc
    .record({
      firstFolio: fc.integer({ min: 1, max: 5 }),
      sheets: fc.integer({ min: 1, max: 8 }),
      frenteLines: fc.integer({ min: 1, max: 6 }),
      vueltoLines: fc.integer({ min: 1, max: 6 }),
      voidMask: fc.array(fc.boolean(), { minLength: 8, maxLength: 8 }),
      count: fc.integer({ min: 0, max: 120 }),
      startIndex: fc.nat(),
    })
    .filter(({ sheets, voidMask }) => voidMask.slice(0, sheets).some((isVoid) => !isVoid));

  it('continuity with nextPosition, no void folio, virtual only after the book (500 runs)', () => {
    fc.assert(
      fc.property(
        caseArb,
        ({ firstFolio, sheets, frenteLines, vueltoLines, voidMask, count, startIndex }) => {
          const lastFolio = firstFolio + sheets - 1;
          const voidFolios = voidMask
            .slice(0, sheets)
            .flatMap((isVoid, i) => (isVoid ? [firstFolio + i] : []));
          const layoutBook: BookLayout = {
            lineCount: { FRENTE: frenteLines, VUELTO: vueltoLines },
            firstFolio,
            lastFolio,
            voidFolios,
          };
          // Every usable position, in order, to pick a valid start.
          const usable = [];
          for (let folio = firstFolio; folio <= lastFolio; folio++) {
            if (voidFolios.includes(folio)) continue;
            for (let line = 1; line <= frenteLines; line++)
              usable.push({ folio, side: 'FRENTE' as const, line });
            for (let line = 1; line <= vueltoLines; line++)
              usable.push({ folio, side: 'VUELTO' as const, line });
          }
          const start = usable[startIndex % usable.length];
          if (start === undefined) return;
          const result = placeLines(count, {
            start,
            book: { firstFolio, lastFolio, voidFolios },
            sheet: sheet({ frenteLines, vueltoLines }),
          });
          expect(result.slots).toHaveLength(count);
          const available = usable.length - usable.indexOf(start);
          expect(result.missingLines).toBe(Math.max(0, count - available));
          result.slots.forEach((slot, i) => {
            if (slot.virtual === true) {
              expect(slot.folio).toBeGreaterThan(lastFolio);
            } else {
              expect(voidFolios).not.toContain(slot.folio);
              const previous = result.slots[i - 1];
              const position = { folio: slot.folio, side: slot.side, line: slot.lineNo };
              if (previous !== undefined) {
                const prev = { folio: previous.folio, side: previous.side, line: previous.lineNo };
                expect(nextPosition(prev, layoutBook)).toEqual(position);
              } else {
                expect(position).toEqual(start);
              }
            }
            if (i > 0 && result.slots[i - 1]?.virtual === true) expect(slot.virtual).toBe(true);
          });
        },
      ),
      { numRuns: 500, seed: inject('fcSeed') },
    );
  });
});
