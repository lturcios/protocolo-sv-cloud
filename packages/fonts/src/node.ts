/**
 * Node entry of @psv/fonts: reads font bytes from `files/` (API, worker, PDF renderer, tests).
 * The layout engine never reads files; it receives these bytes (ADR-0001).
 */
import { readFileSync } from 'node:fs';
import { fontUrl, type FontId } from './index.js';

/**
 * Bytes of a font as a plain `Uint8Array` (not a Node `Buffer`), a fresh copy on every call.
 * Throws `RangeError` for an unknown id.
 */
export function loadFontBytes(id: FontId): Uint8Array {
  return new Uint8Array(readFileSync(fontUrl(id)));
}
