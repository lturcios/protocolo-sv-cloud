/**
 * Test-data helpers (`@psv/domain/testing`). Never import from production code.
 */
import { duiCheckDigit } from '../dui.js';

/** mulberry32: small deterministic PRNG, enough for fixtures. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic fictional DUI (`9#######-#`) with a valid DR-060 check digit. Current DUIs
 * start with 0, so the 9xxxxxxx range is unlikely to belong to a real person (not a guarantee).
 */
export function fakeDui(seed: number): string {
  if (!Number.isInteger(seed)) throw new RangeError('fakeDui seed must be an integer');
  const random = mulberry32(seed);
  let first8 = '9';
  for (let i = 0; i < 7; i++) first8 += String(Math.floor(random() * 10));
  return `${first8}-${String(duiCheckDigit(first8))}`;
}
