import type { Position as DomainPosition } from '@psv/domain';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  ErrorResponse,
  Id,
  IsoDate,
  IsoDateTime,
  PaginationQuery,
  paginated,
  Position,
  PrinterOffsets,
  PrinterProfileOffsets,
  SheetGeometry,
  Typography,
} from './index.js';

describe('Typography (spec 06 §5)', () => {
  const base = { family: 'MONO', sizePt: 12 } as const;

  it('S24: rejects 8.25 pt and accepts 8.5 pt (8–16, step 0.5)', () => {
    expect(Typography.safeParse({ ...base, sizePt: 8.25 }).success).toBe(false);
    expect(Typography.safeParse({ ...base, sizePt: 8.5 }).success).toBe(true);
  });

  it.each([7.5, 16.5, 0, Number.NaN])('rejects sizePt %d outside 8–16', (sizePt) => {
    expect(Typography.safeParse({ ...base, sizePt }).success).toBe(false);
  });

  it.each([8, 10.5, 16])('accepts sizePt %d', (sizePt) => {
    expect(Typography.safeParse({ ...base, sizePt }).success).toBe(true);
  });

  it('fills the defaults of spec 06 §5', () => {
    expect(Typography.parse(base)).toEqual({
      family: 'MONO',
      sizePt: 12,
      align: 'JUSTIFY',
      blankFill: 'DASHES',
      fillerMinMm: 3,
      dashChar: '-',
      minWordGapRatio: 1,
      maxWordGapRatio: 3,
      hyphenation: 'FORCED_ONLY',
      paragraphMode: 'CONTINUOUS',
    });
  });

  it('keeps explicit values and the optional keepNbsp', () => {
    const custom = {
      family: 'SERIF',
      sizePt: 11,
      align: 'LEFT',
      blankFill: 'LINE',
      fillerMinMm: 5,
      dashChar: '-',
      minWordGapRatio: 0.8,
      maxWordGapRatio: 2.5,
      hyphenation: 'NONE',
      paragraphMode: 'NEW_LINE',
      keepNbsp: true,
    } as const;
    expect(Typography.parse(custom)).toEqual(custom);
  });

  it.each([
    ['an unknown family', { family: 'COMIC' }],
    ['a missing family', { family: undefined }],
    ['an unknown align', { align: 'CENTER' }],
    ['another dash char', { dashChar: '_' }],
    ['a negative fillerMinMm', { fillerMinMm: -1 }],
    ['minWordGapRatio above 1', { minWordGapRatio: 1.2 }],
    ['minWordGapRatio of 0', { minWordGapRatio: 0 }],
    ['maxWordGapRatio below 1', { maxWordGapRatio: 0.9 }],
    ['an unknown key', { kerning: true }],
  ])('rejects %s', (_label, patch) => {
    expect(Typography.safeParse({ ...base, ...patch }).success).toBe(false);
  });
});

describe('PrinterOffsets (FR-PRN-01)', () => {
  const base = { dxMm: 0, dyMm: 0, scaleX: 1, scaleY: 1 };

  it('S25: rejects scaleX = 1.06', () => {
    expect(PrinterOffsets.safeParse({ ...base, scaleX: 1.06 }).success).toBe(false);
  });

  it.each([
    { dxMm: -10, dyMm: 10, scaleX: 0.95, scaleY: 1.05 },
    { dxMm: 0.3, dyMm: -9.9, scaleX: 1.001, scaleY: 0.999 },
    { dxMm: 2.7, dyMm: -0.1, scaleX: 1.013, scaleY: 0.987 },
  ])('accepts limits and decimal steps %o', (offsets) => {
    expect(PrinterOffsets.parse(offsets)).toEqual(offsets);
  });

  it.each([
    ['dxMm beyond 10 mm', { dxMm: 10.1 }],
    ['dyMm beyond -10 mm', { dyMm: -10.1 }],
    ['dxMm off the 0.1 mm step', { dxMm: 0.25 }],
    ['scaleY below 0.950', { scaleY: 0.949 }],
    ['scaleX off the 0.001 step', { scaleX: 1.0005 }],
    ['a missing field', { scaleY: undefined }],
    ['an unknown key', { rotation: 0 }],
  ])('rejects %s', (_label, patch) => {
    expect(PrinterOffsets.safeParse({ ...base, ...patch }).success).toBe(false);
  });

  it('PrinterProfileOffsets holds one adjustment per side', () => {
    const offsets = { FRENTE: base, VUELTO: { ...base, dxMm: 0.5 } };
    expect(PrinterProfileOffsets.parse(offsets)).toEqual(offsets);
    expect(PrinterProfileOffsets.safeParse({ FRENTE: base }).success).toBe(false);
  });
});

describe('SheetGeometry (spec 06 §4)', () => {
  const side = {
    lineCount: 30,
    firstBaselineMm: 40,
    linePitchMm: 8,
    marginLeftMm: 30,
    marginRightMm: 20,
  };
  const geometry = { widthMm: 216, heightMm: 330, sides: { FRENTE: side, VUELTO: side } };

  it('accepts a valid geometry', () => {
    expect(SheetGeometry.parse(geometry)).toEqual(geometry);
  });

  it('accepts baselinesMm with one entry per line', () => {
    const baselinesMm = Array.from({ length: 30 }, (_, i) => 40 + i * 8);
    const withBaselines = {
      ...geometry,
      sides: { FRENTE: { ...side, baselinesMm }, VUELTO: side },
    };
    expect(SheetGeometry.parse(withBaselines)).toEqual(withBaselines);
  });

  it.each([
    ['baselinesMm of the wrong length', { baselinesMm: [40, 48] }],
    ['margins that leave no usable width', { marginLeftMm: 120, marginRightMm: 96 }],
    ['a last baseline beyond the sheet', { lineCount: 40 }],
    ['a zero line count', { lineCount: 0 }],
    ['a zero line pitch', { linePitchMm: 0 }],
    ['a negative margin', { marginLeftMm: -1 }],
  ])('rejects a side with %s', (_label, patch) => {
    const bad = { ...geometry, sides: { FRENTE: { ...side, ...patch }, VUELTO: side } };
    expect(SheetGeometry.safeParse(bad).success).toBe(false);
  });

  it('rejects a non-positive sheet size', () => {
    expect(SheetGeometry.safeParse({ ...geometry, widthMm: 0 }).success).toBe(false);
  });
});

describe('Position', () => {
  it('parses into the @psv/domain Position type', () => {
    const position: DomainPosition = Position.parse({ folio: 3, side: 'VUELTO', line: 30 });
    expect(position).toEqual({ folio: 3, side: 'VUELTO', line: 30 });
  });

  it.each([
    { folio: 0, side: 'FRENTE', line: 1 },
    { folio: 1, side: 'LADO', line: 1 },
    { folio: 1, side: 'FRENTE', line: 1.5 },
  ])('rejects %o', (bad) => {
    expect(Position.safeParse(bad).success).toBe(false);
  });
});

describe('ids and dates', () => {
  it('Id accepts a UUID (crypto.randomUUID, docs/05) and rejects anything else', () => {
    expect(Id.safeParse('3f1c9a52-8d4e-4b7a-9c21-5e6f7a8b9c0d').success).toBe(true);
    expect(Id.safeParse('123').success).toBe(false);
  });

  it('IsoDate accepts YYYY-MM-DD only', () => {
    expect(IsoDate.safeParse('2026-11-28').success).toBe(true);
    expect(IsoDate.safeParse('28/11/2026').success).toBe(false);
  });

  it('IsoDateTime accepts UTC timestamps', () => {
    expect(IsoDateTime.safeParse('2026-11-28T16:00:00Z').success).toBe(true);
    expect(IsoDateTime.safeParse('2026-11-28').success).toBe(false);
  });
});

describe('pagination (cursor, max 100)', () => {
  it('defaults limit to 20 and coerces query strings', () => {
    expect(PaginationQuery.parse({})).toEqual({ limit: 20 });
    expect(PaginationQuery.parse({ cursor: 'abc', limit: '50' })).toEqual({
      cursor: 'abc',
      limit: 50,
    });
  });

  it.each([{ limit: 0 }, { limit: 101 }, { limit: '2.5' }, { cursor: '' }])('rejects %o', (bad) => {
    expect(PaginationQuery.safeParse(bad).success).toBe(false);
  });

  it('paginated(item) wraps items with nextCursor', () => {
    const page = paginated(z.object({ name: z.string() }));
    expect(page.parse({ items: [{ name: 'a' }], nextCursor: null })).toEqual({
      items: [{ name: 'a' }],
      nextCursor: null,
    });
    expect(page.safeParse({ items: [{ name: 1 }], nextCursor: null }).success).toBe(false);
  });
});

describe('ErrorResponse', () => {
  it('matches { error: { code, message, details? } } with a PSV code', () => {
    const body = { error: { code: 'PSV-BOOK-001', message: 'El libro debe tener al menos…' } };
    expect(ErrorResponse.parse(body)).toEqual(body);
    const withDetails = { error: { ...body.error, details: { field: 'sheetCount' } } };
    expect(ErrorResponse.parse(withDetails)).toEqual(withDetails);
  });

  it('rejects a code outside PSV-<AREA>-<NNN> and a stack trace field', () => {
    expect(ErrorResponse.safeParse({ error: { code: 'E1', message: 'x' } }).success).toBe(false);
    expect(
      ErrorResponse.safeParse({ error: { code: 'PSV-BOOK-001', message: 'x', stack: 'at …' } })
        .success,
    ).toBe(false);
  });
});
