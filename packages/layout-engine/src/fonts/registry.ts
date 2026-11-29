/**
 * Font registry (spec 06 §2): the engine receives font bytes from @psv/fonts and opens them with
 * fontkit itself. It never reads files (ADR-0001).
 *
 * Glyph advances come straight from each glyph (`glyphForCodePoint(cp).advanceWidth`), one code
 * point at a time. No shaping runs, so there is no kerning and there are no ligatures (spec 06
 * §5): the screen, the PDF and the measurement all use the same widths.
 */
import { FONT_IDS, FONTS, fontInfo, type FontId, type TypographyFamily } from '@psv/fonts';
import { create } from 'fontkit';

/** The part of a fontkit font the engine uses. */
export interface FontkitFont {
  readonly unitsPerEm: number;
  hasGlyphForCodePoint(codePoint: number): boolean;
  glyphForCodePoint(codePoint: number): { readonly advanceWidth: number };
}

/** Opens font bytes; injectable so tests can observe fontkit calls. */
export type OpenFont = (bytes: Uint8Array) => FontkitFont;

/** A registered font, ready to measure. */
export interface LoadedFont {
  readonly id: FontId;
  readonly unitsPerEm: number;
  /** Advance in font units, or `null` when the font has no glyph for the code point. */
  advance(codePoint: number): number | null;
  /** Advance of "?", used for missing glyphs (UNKNOWN_GLYPH). */
  readonly fallbackAdvance: number;
}

export interface FontRegistry {
  /** Registers the bytes of a font from @psv/fonts. Each id can be registered once. */
  register(fontId: FontId, bytes: Uint8Array): void;
  has(fontId: FontId): boolean;
  /** Throws when the font was not registered. */
  font(fontId: FontId): LoadedFont;
}

const QUESTION_MARK = 0x3f;

function isFontkitFont(value: unknown): value is FontkitFont {
  if (typeof value !== 'object' || value === null) return false;
  const font = value as Partial<FontkitFont>;
  return (
    typeof font.unitsPerEm === 'number' &&
    typeof font.hasGlyphForCodePoint === 'function' &&
    typeof font.glyphForCodePoint === 'function'
  );
}

/** Opens a single TrueType/OpenType font with fontkit (font collections are rejected). */
export const openFontkit: OpenFont = (bytes) => {
  const font = create(bytes);
  if (!isFontkitFont(font)) throw new Error('Font bytes must contain a single font');
  return font;
};

function loadFont(id: FontId, font: FontkitFont): LoadedFont {
  const advance = (codePoint: number): number | null =>
    font.hasGlyphForCodePoint(codePoint) ? font.glyphForCodePoint(codePoint).advanceWidth : null;
  const fallbackAdvance = advance(QUESTION_MARK);
  if (fallbackAdvance === null) throw new Error(`Font has no "?" glyph: ${id}`);
  return { id, unitsPerEm: font.unitsPerEm, advance, fallbackAdvance };
}

export function createFontRegistry(options: { readonly openFont?: OpenFont } = {}): FontRegistry {
  const openFont = options.openFont ?? openFontkit;
  const fonts = new Map<FontId, LoadedFont>();
  return {
    register(fontId, bytes) {
      fontInfo(fontId); // RangeError for an unknown id
      if (!(bytes instanceof Uint8Array) || bytes.length === 0) {
        throw new RangeError(`Font bytes must be a non-empty Uint8Array: ${fontId}`);
      }
      if (fonts.has(fontId)) throw new Error(`Font already registered: ${fontId}`);
      fonts.set(fontId, loadFont(fontId, openFont(bytes)));
    },
    has: (fontId) => fonts.has(fontId),
    font(fontId) {
      const font = fonts.get(fontId);
      if (font === undefined) throw new Error(`Font not registered: ${fontId}`);
      return font;
    },
  };
}

/** Font of a typography family with bold and italic (spec 06 §3 runs, §5 family). */
export function fontIdFor(family: TypographyFamily, bold: boolean, italic: boolean): FontId {
  const id = FONT_IDS.find((candidate) => {
    const font = FONTS[candidate];
    return font.typography === family && font.bold === bold && font.italic === italic;
  });
  if (id === undefined) throw new RangeError(`Unknown typography family: ${String(family)}`);
  return id;
}
