/**
 * Free fonts with the metrics of the fonts notaries use (ADR-0005): Liberation Mono ≈ Courier
 * New, Liberation Serif ≈ Times New Roman, Liberation Sans ≈ Arial. SIL Open Font License 1.1
 * (`files/OFL.txt`); sha256 of every file in `files/fonts.manifest.json`.
 *
 * This entry is safe for the browser and for the pure layout engine: it reads no files. Node
 * code loads bytes with `@psv/fonts/node`.
 */

/** Liberation Fonts release in `files/` (keep equal to `files/fonts.manifest.json`). */
export const FONTS_VERSION = '2.1.5';

/** Font ids of docs/06 §2, in manifest order. */
export const FONT_IDS = [
  'liberation-mono',
  'liberation-mono-bold',
  'liberation-mono-italic',
  'liberation-mono-bolditalic',
  'liberation-serif',
  'liberation-serif-bold',
  'liberation-serif-italic',
  'liberation-serif-bolditalic',
  'liberation-sans',
  'liberation-sans-bold',
  'liberation-sans-italic',
  'liberation-sans-bolditalic',
] as const;

export type FontId = (typeof FONT_IDS)[number];

/** `Typography.family` of docs/06 §5. */
export type TypographyFamily = 'MONO' | 'SERIF' | 'SANS';

export type FontStyle = 'Regular' | 'Bold' | 'Italic' | 'BoldItalic';

export interface FontInfo {
  readonly id: FontId;
  readonly family: string;
  readonly typography: TypographyFamily;
  readonly style: FontStyle;
  readonly bold: boolean;
  readonly italic: boolean;
  /** File name inside `files/`. */
  readonly file: string;
}

const FAMILIES = [
  { typography: 'MONO', name: 'Mono' },
  { typography: 'SERIF', name: 'Serif' },
  { typography: 'SANS', name: 'Sans' },
] as const;

const STYLES = [
  { style: 'Regular', suffix: '', bold: false, italic: false },
  { style: 'Bold', suffix: '-bold', bold: true, italic: false },
  { style: 'Italic', suffix: '-italic', bold: false, italic: true },
  { style: 'BoldItalic', suffix: '-bolditalic', bold: true, italic: true },
] as const;

/** Catalog of the 12 fonts by id. */
export const FONTS: Readonly<Record<FontId, FontInfo>> = Object.freeze(
  Object.fromEntries(
    FAMILIES.flatMap(({ typography, name }) =>
      STYLES.map(({ style, suffix, bold, italic }) => {
        const id = `liberation-${name.toLowerCase()}${suffix}` as FontId;
        const info: FontInfo = Object.freeze({
          id,
          family: `Liberation ${name}`,
          typography,
          style,
          bold,
          italic,
          file: `Liberation${name}-${style}.ttf`,
        });
        return [id, info];
      }),
    ),
  ) as Record<FontId, FontInfo>,
);

/** Catalog entry; throws `RangeError` for an unknown id (for callers outside TypeScript). */
export function fontInfo(id: FontId): FontInfo {
  if (!Object.hasOwn(FONTS, id)) throw new RangeError(`Unknown font id: ${String(id)}`);
  return FONTS[id];
}

/**
 * URL of the font file, for `@font-face` in the web app and for Node. The web must load these
 * same bytes, the ones the engine measures (ADR-0005).
 */
export function fontUrl(id: FontId): URL {
  const { file } = fontInfo(id);
  return new URL(`../files/${file}`, import.meta.url);
}
