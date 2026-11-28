import { describe, expect, it } from 'vitest';
import { EL_SALVADOR_TZ, FixedClock, todayIn } from './index.js';

describe('FixedClock', () => {
  it('always returns the configured instant', () => {
    const clock = new FixedClock('2026-03-15T16:00:00Z');
    expect(clock.now().toISOString()).toBe('2026-03-15T16:00:00.000Z');
    expect(clock.now().toISOString()).toBe('2026-03-15T16:00:00.000Z');
  });

  it('returns a copy, so callers cannot move the clock', () => {
    const clock = new FixedClock('2026-03-15T16:00:00Z');
    clock.now().setUTCFullYear(2000);
    expect(clock.now().toISOString()).toBe('2026-03-15T16:00:00.000Z');
  });

  it('rejects an invalid instant', () => {
    expect(() => new FixedClock('not a date')).toThrow(RangeError);
  });
});

describe('todayIn', () => {
  it('uses America/El_Salvador (UTC-6, no DST) by default', () => {
    expect(EL_SALVADOR_TZ).toBe('America/El_Salvador');
    expect(todayIn(new FixedClock('2026-11-28T05:59:59Z'))).toBe('2026-11-27');
    expect(todayIn(new FixedClock('2026-11-28T06:00:00Z'))).toBe('2026-11-28');
  });

  it('does not shift in northern summer (no DST in El Salvador)', () => {
    expect(todayIn(new FixedClock('2026-07-01T05:59:59Z'))).toBe('2026-06-30');
    expect(todayIn(new FixedClock('2026-07-01T06:00:00Z'))).toBe('2026-07-01');
  });

  it('accepts another time zone', () => {
    expect(todayIn(new FixedClock('2026-11-28T05:59:59Z'), 'UTC')).toBe('2026-11-28');
  });
});
