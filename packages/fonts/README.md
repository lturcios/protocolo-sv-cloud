# @psv/fonts

Liberation Fonts 2.1.5 (Mono, Serif and Sans; Regular, Bold, Italic and BoldItalic), with the
metrics of Courier New, Times New Roman and Arial (ADR-0005). License: SIL Open Font License 1.1
(`files/OFL.txt`). The files are the unmodified official release; the name "Liberation" is a
reserved font name, so the files must not be modified under that name.

| Entry | Use |
| --- | --- |
| `@psv/fonts` | `FONT_IDS`, `FontId`, `FONTS` (family, style, weight, slant, file), `FONTS_VERSION`, `fontInfo(id)`, `fontUrl(id)` for `@font-face`. Reads no files: safe for the browser and the layout engine. |
| `@psv/fonts/node` | `loadFontBytes(id)`: a fresh plain `Uint8Array` of the file (API, worker, PDF renderer, tests). |

The engine measures these exact bytes, and the web and the PDF must use the same ones.

## Updating the fonts

1. Download the TTF archive of the new release from
   <https://github.com/liberationfonts/liberation-fonts/releases> and replace the 12 `.ttf` files
   and `files/OFL.txt`.
2. `pnpm --filter @psv/fonts manifest <version> <archive-url> <archive-sha256>`, then
   `pnpm exec prettier --write packages/fonts/files/fonts.manifest.json`.
3. Set `FONTS_VERSION` in `src/index.ts`. `pnpm --filter @psv/fonts test` checks every sha256.
4. New glyph metrics change the layout output: bump `ENGINE_VERSION` and review the golden files
   (docs/06).
