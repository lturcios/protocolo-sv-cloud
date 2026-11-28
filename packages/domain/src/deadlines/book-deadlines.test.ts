import { describe, expect, it } from 'vitest';
import { computeBookDeadlines, FixedClock, type RuleParamOverride } from '../index.js';

const clock = new FixedClock('2026-11-28T16:00:00Z');

const always = (key: string, value: unknown, verified = false): RuleParamOverride => ({
  key,
  value,
  effectiveFrom: '2000-01-01',
  sourceRef: 'DR-010',
  verified,
});

describe('computeBookDeadlines', () => {
  it('S9: DAY_BEFORE_ANNIVERSARY gives the day before the first anniversary', () => {
    expect(computeBookDeadlines({ authorizedAt: '2026-09-21', clock }).lastDayToAuthorize).toBe(
      '2027-09-20',
    );
  });

  it('S9: ANNIVERSARY gives the anniversary itself', () => {
    const overrides = [always('book.validity', { years: 1, lastDayRule: 'ANNIVERSARY' })];
    expect(
      computeBookDeadlines({ authorizedAt: '2026-09-21', clock, overrides }).lastDayToAuthorize,
    ).toBe('2027-09-21');
  });

  it('S10: digital delivery is 15 calendar days after exhaustion', () => {
    const result = computeBookDeadlines({
      authorizedAt: '2026-09-21',
      exhaustedAt: '2027-03-10',
      clock,
    });
    expect(result.digitalDeliveryDue).toBe('2027-03-25');
  });

  it('S11: a 29 February authorization normalizes the anniversary to 28 February', () => {
    expect(computeBookDeadlines({ authorizedAt: '2028-02-29', clock }).lastDayToAuthorize).toBe(
      '2029-02-27',
    );
    const overrides = [always('book.validity', { years: 1, lastDayRule: 'ANNIVERSARY' })];
    expect(
      computeBookDeadlines({ authorizedAt: '2028-02-29', clock, overrides }).lastDayToAuthorize,
    ).toBe('2029-02-28');
  });

  it('counts digital delivery from the end of validity when the book is not exhausted', () => {
    const result = computeBookDeadlines({ authorizedAt: '2026-09-21', clock });
    expect(result.digitalDeliveryDue).toBe('2027-10-05');
  });

  it('counts digital delivery from the end of validity when exhaustion comes later', () => {
    const result = computeBookDeadlines({
      authorizedAt: '2026-09-21',
      exhaustedAt: '2027-12-01',
      clock,
    });
    expect(result.digitalDeliveryDue).toBe('2027-10-05');
  });

  it('accepts a null exhaustedAt (database rows)', () => {
    const result = computeBookDeadlines({ authorizedAt: '2026-09-21', exhaustedAt: null, clock });
    expect(result.digitalDeliveryDue).toBe('2027-10-05');
  });

  it('does not move a calendar deadline that falls on a weekend (OQ-022)', () => {
    // 2027-03-05 is a Friday; +15 calendar days is Saturday 2027-03-20.
    const result = computeBookDeadlines({
      authorizedAt: '2026-09-21',
      exhaustedAt: '2027-03-05',
      clock,
    });
    expect(result.digitalDeliveryDue).toBe('2027-03-20');
  });

  it('BUSINESS skips Saturdays and Sundays', () => {
    const overrides = [always('digitalDelivery', { days: 15, dayType: 'BUSINESS' })];
    // Wednesday 2027-03-10 + 15 business days = Wednesday 2027-03-31.
    const result = computeBookDeadlines({
      authorizedAt: '2026-09-21',
      exhaustedAt: '2027-03-10',
      clock,
      overrides,
    });
    expect(result.digitalDeliveryDue).toBe('2027-03-31');
  });

  it('BUSINESS also skips the configured holidays', () => {
    const overrides = [always('digitalDelivery', { days: 15, dayType: 'BUSINESS' })];
    const result = computeBookDeadlines({
      authorizedAt: '2026-09-21',
      exhaustedAt: '2027-03-10',
      clock,
      overrides,
      holidays: ['2027-03-25', '2027-03-26'],
    });
    expect(result.digitalDeliveryDue).toBe('2027-04-02');
  });

  it('ignores holidays for CALENDAR deadlines', () => {
    const result = computeBookDeadlines({
      authorizedAt: '2026-09-21',
      exhaustedAt: '2027-03-10',
      clock,
      holidays: ['2027-03-15'],
    });
    expect(result.digitalDeliveryDue).toBe('2027-03-25');
  });

  it('S26: testimonies end 15 business days after the end of validity (Decreto 788, Art. 43)', () => {
    // Last day Monday 2027-09-20 + 15 business days = Monday 2027-10-11.
    expect(computeBookDeadlines({ authorizedAt: '2026-09-21', clock }).testimonyWindowEnd).toBe(
      '2027-10-11',
    );
  });

  it('S26: the testimony business-day count skips the configured holidays', () => {
    const result = computeBookDeadlines({
      authorizedAt: '2026-09-21',
      clock,
      holidays: ['2027-09-21', '2027-10-01'],
    });
    expect(result.testimonyWindowEnd).toBe('2027-10-13');
  });

  it('S26: delivering the electronic book ends the testimony window', () => {
    const delivered = computeBookDeadlines({
      authorizedAt: '2026-09-21',
      exhaustedAt: '2027-03-10',
      deliveredAt: '2027-03-20',
      clock,
    });
    expect(delivered.testimonyWindowEnd).toBe('2027-03-20');
  });

  it('S26: a delivery after the window does not extend it', () => {
    const late = computeBookDeadlines({
      authorizedAt: '2026-09-21',
      deliveredAt: '2027-10-20',
      clock,
    });
    expect(late.testimonyWindowEnd).toBe('2027-10-11');
  });

  it('S26: exhaustion alone does not end the testimony window (OQ-024)', () => {
    const exhausted = computeBookDeadlines({
      authorizedAt: '2026-09-21',
      exhaustedAt: '2027-03-10',
      clock,
    });
    expect(exhausted.testimonyWindowEnd).toBe('2027-10-11');
  });

  it('honors a testimony window override in calendar days or of zero days', () => {
    const calendar = [always('testimonyWindow', { extraDays: 15, dayType: 'CALENDAR' })];
    expect(
      computeBookDeadlines({ authorizedAt: '2026-09-21', clock, overrides: calendar })
        .testimonyWindowEnd,
    ).toBe('2027-10-05');
    const none = [always('testimonyWindow', { extraDays: 0, dayType: 'BUSINESS' })];
    expect(
      computeBookDeadlines({ authorizedAt: '2026-09-21', clock, overrides: none })
        .testimonyWindowEnd,
    ).toBe('2027-09-20');
  });

  it('S12: is UNVERIFIED with the current defaults and lists the sources used', () => {
    const result = computeBookDeadlines({ authorizedAt: '2026-09-21', clock });
    expect(result.certainty).toBe('UNVERIFIED');
    expect(result.sourceRefs).toEqual([
      'DR-010/LR-003',
      'DR-011/LR-004/LR-005',
      'DR-012/LR-003/LR-006/LR-009',
    ]);
  });

  it('S12: is VERIFIED only when every parameter used is verified', () => {
    // testimonyWindow is verified by default (LR-009); the other two need verified overrides.
    const verifiedAll = [
      always('book.validity', { years: 1, lastDayRule: 'DAY_BEFORE_ANNIVERSARY' }, true),
      always('digitalDelivery', { days: 15, dayType: 'CALENDAR' }, true),
    ];
    expect(
      computeBookDeadlines({ authorizedAt: '2026-09-21', clock, overrides: verifiedAll }).certainty,
    ).toBe('VERIFIED');
    expect(
      computeBookDeadlines({
        authorizedAt: '2026-09-21',
        clock,
        overrides: verifiedAll.slice(0, 1),
      }).certainty,
    ).toBe('UNVERIFIED');
    const unverifiedTestimony = [
      ...verifiedAll,
      always('testimonyWindow', { extraDays: 15, dayType: 'BUSINESS' }, false),
    ];
    expect(
      computeBookDeadlines({ authorizedAt: '2026-09-21', clock, overrides: unverifiedTestimony })
        .certainty,
    ).toBe('UNVERIFIED');
  });

  it('resolves parameters with today in El Salvador (OQ-021)', () => {
    const overrides: RuleParamOverride[] = [
      {
        key: 'digitalDelivery',
        value: { days: 10, dayType: 'CALENDAR' },
        effectiveFrom: '2027-01-01',
        sourceRef: 'LR-004',
        verified: true,
      },
    ];
    const input = { authorizedAt: '2026-09-21', exhaustedAt: '2027-03-10', overrides };
    // 2027-01-01T05:59Z is still 2026-12-31 in El Salvador: the default (15 days) applies.
    const before = new FixedClock('2027-01-01T05:59:00Z');
    expect(computeBookDeadlines({ ...input, clock: before }).digitalDeliveryDue).toBe('2027-03-25');
    const after = new FixedClock('2027-01-01T06:00:00Z');
    expect(computeBookDeadlines({ ...input, clock: after }).digitalDeliveryDue).toBe('2027-03-20');
  });

  it.each([
    ['a malformed authorizedAt', { authorizedAt: '21/09/2026' }],
    ['a malformed exhaustedAt', { authorizedAt: '2026-09-21', exhaustedAt: '2027-3-10' }],
    ['exhaustedAt before authorizedAt', { authorizedAt: '2026-09-21', exhaustedAt: '2026-09-20' }],
    ['a malformed holiday', { authorizedAt: '2026-09-21', holidays: ['2027-13-01'] }],
    ['a malformed deliveredAt', { authorizedAt: '2026-09-21', deliveredAt: '20/03/2027' }],
    ['deliveredAt before authorizedAt', { authorizedAt: '2026-09-21', deliveredAt: '2026-09-01' }],
    [
      'deliveredAt before exhaustedAt',
      { authorizedAt: '2026-09-21', exhaustedAt: '2027-03-10', deliveredAt: '2027-03-09' },
    ],
  ])('rejects %s with RangeError', (_label, input) => {
    expect(() => computeBookDeadlines({ ...input, clock })).toThrow(RangeError);
  });
});
