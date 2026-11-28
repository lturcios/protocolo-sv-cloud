import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DUI_WEIGHTS, isValidDui, normalizeDui } from '../index.js';
import { fakeDui } from './index.js';

const params = { numRuns: 500, seed: Number(process.env.FC_SEED ?? 42) };

const replaceDigit = (dui: string, index: number, digit: number): string =>
  dui.slice(0, index) + String(digit) + dui.slice(index + 1);

// Index of each digit inside "########-#": 0..7, then 9 for the check digit (weight 1).
const POSITIONS = [0, 1, 2, 3, 4, 5, 6, 7, 9] as const;
const weightAt = (position: number): number => (position === 9 ? 1 : (DUI_WEIGHTS[position] ?? 0));

describe('fakeDui', () => {
  it('is deterministic for a seed and changes with the seed', () => {
    expect(fakeDui(1)).toBe(fakeDui(1));
    expect(fakeDui(1)).not.toBe(fakeDui(2));
  });

  it('uses the 9xxxxxxx range, unlikely to be issued to a real person', () => {
    expect(fakeDui(7)).toMatch(/^9\d{7}-\d$/);
  });

  it('rejects a non-integer seed', () => {
    expect(() => fakeDui(1.5)).toThrow(RangeError);
  });
});

describe('DUI properties (fast-check, 500 runs)', () => {
  it('every fakeDui is valid and in the 9xxxxxxx range', () => {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        const dui = fakeDui(seed);
        expect(dui).toMatch(/^9\d{7}-\d$/);
        expect(isValidDui(dui)).toBe(true);
      }),
      params,
    );
  });

  it('changing one digit is detected exactly when weight × difference is not a multiple of 10', () => {
    const change = fc.record({
      seed: fc.integer(),
      position: fc.constantFrom(...POSITIONS),
      delta: fc.integer({ min: 1, max: 9 }),
    });
    fc.assert(
      fc.property(change, ({ seed, position, delta }) => {
        const dui = fakeDui(seed);
        const digit = Number(dui[position]);
        const altered = replaceDigit(dui, position, (digit + delta) % 10);
        const detectable = (weightAt(position) * delta) % 10 !== 0;
        expect(isValidDui(altered)).toBe(!detectable);
      }),
      params,
    );
  });

  it('a change in the check digit or in a digit with weight 9, 7 or 3 is always detected', () => {
    const change = fc.record({
      seed: fc.integer(),
      position: fc.constantFrom(0, 2, 6, 9),
      delta: fc.integer({ min: 1, max: 9 }),
    });
    fc.assert(
      fc.property(change, ({ seed, position, delta }) => {
        const dui = fakeDui(seed);
        const altered = replaceDigit(dui, position, (Number(dui[position]) + delta) % 10);
        expect(isValidDui(altered)).toBe(false);
      }),
      params,
    );
  });

  it('documents a change DR-060 cannot detect (weight 8, difference 5)', () => {
    expect(isValidDui('00000000-0')).toBe(true);
    expect(isValidDui('05000000-0')).toBe(true);
  });

  it('normalizeDui restores any valid DUI typed without hyphen or with spaces', () => {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        const dui = fakeDui(seed);
        expect(normalizeDui(dui.replace('-', ''))).toBe(dui);
        expect(normalizeDui(` ${dui.slice(0, 4)} ${dui.slice(4)} `)).toBe(dui);
      }),
      params,
    );
  });
});
