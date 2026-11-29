/**
 * Text measurement (spec 06 §5, §9). A word is measured as the sum of the integer advances of
 * its code points, in font units, and converted to millimetres once at the end, so rounding
 * errors never accumulate. Widths are cached per (font, text) in font units; a different size
 * reuses the same entry.
 */
import type { FontId } from '@psv/fonts';
import type { FontRegistry } from './fonts/registry.js';
import { Lru } from './lru.js';

/** 1 pt = 25.4/72 mm (spec 06 §5). */
export const PT_TO_MM = 25.4 / 72;

/** Default number of cached words (spec 06 §9). */
const DEFAULT_CACHE_SIZE = 20_000;

/** Font ids never contain NUL, so this keeps cache keys unique. */
const KEY_SEPARATOR = String.fromCharCode(0);

/** Style of a word: font, size and underline (spec 06 §2, `LaidOutWord.style`). */
export interface TextStyle {
  readonly fontId: FontId;
  readonly sizePt: number;
  readonly underline?: boolean;
}

export interface WordMeasure {
  /** Sum of the glyph advances in font units (an integer). */
  readonly units: number;
  readonly unitsPerEm: number;
  readonly widthMm: number;
  /** Characters without a glyph in the font, measured as "?" (UNKNOWN_GLYPH), in order. */
  readonly unknownChars: readonly string[];
}

export interface Measurer {
  /** Width in mm, not rounded (spec 06 §2 `measure`). */
  measure(text: string, style: TextStyle): number;
  measureWord(text: string, style: TextStyle): WordMeasure;
  readonly cacheSize: number;
}

interface CachedWidth {
  readonly units: number;
  readonly unknownChars: readonly string[];
}

/** `advanceWidth / unitsPerEm * sizePt * 25.4/72` (spec 06 §5). */
export function unitsToMm(units: number, unitsPerEm: number, sizePt: number): number {
  return (units / unitsPerEm) * sizePt * PT_TO_MM;
}

export function createMeasurer(
  registry: FontRegistry,
  options: { readonly cacheSize?: number } = {},
): Measurer {
  const cache = new Lru<string, CachedWidth>(options.cacheSize ?? DEFAULT_CACHE_SIZE);

  function widthInUnits(text: string, fontId: FontId): CachedWidth {
    const key = fontId + KEY_SEPARATOR + text;
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    const font = registry.font(fontId);
    let units = 0;
    const unknownChars: string[] = [];
    for (const char of text) {
      const advance = font.advance(char.codePointAt(0) ?? 0);
      if (advance === null && !unknownChars.includes(char)) unknownChars.push(char);
      units += advance ?? font.fallbackAdvance;
    }
    const width: CachedWidth = { units, unknownChars: Object.freeze(unknownChars) };
    cache.set(key, width);
    return width;
  }

  function measureWord(text: string, style: TextStyle): WordMeasure {
    if (!Number.isFinite(style.sizePt) || style.sizePt <= 0) {
      throw new RangeError('Font size must be a positive number of points');
    }
    const { units, unknownChars } = widthInUnits(text, style.fontId);
    const { unitsPerEm } = registry.font(style.fontId);
    return { units, unitsPerEm, widthMm: unitsToMm(units, unitsPerEm, style.sizePt), unknownChars };
  }

  return {
    measure: (text, style) => measureWord(text, style).widthMm,
    measureWord,
    cacheSize: cache.capacity,
  };
}
