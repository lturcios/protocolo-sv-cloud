import { z } from 'zod';

/**
 * Number in [min, max] on a decimal step (0.5, 0.1, 0.001). Compares in step units with a
 * tolerance, because binary floats make 0.3 / 0.1 = 2.9999999999999996.
 */
export function steppedNumber(min: number, max: number, step: number) {
  return z
    .number()
    .min(min)
    .max(max)
    .refine((value) => Math.abs(value / step - Math.round(value / step)) < 1e-9, {
      message: `Must be a multiple of ${String(step)}`,
    });
}
