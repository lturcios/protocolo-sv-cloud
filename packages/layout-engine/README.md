# @psv/layout-engine

Deterministic layout engine for protocol paper (docs/06-LAYOUT-ENGINE-SPEC.md). It turns a
resolved document into the exact lines of the book: text, styles, coordinates in millimetres and
their place (folio, side, line). The sheet view and the PDF are both drawn from its
`LayoutResult`, so the screen matches the paper (ADR-0001).

Pure TypeScript: no DOM, no Node APIs, no I/O, no clock and no randomness. The same input and the
same `ENGINE_VERSION` give the same result byte for byte (FR-LAY-02), in Node and in the browser.

## Example

```ts
import { createFontRegistry, createLayoutEngine, type LayoutInput } from '@psv/layout-engine';
import { FONT_IDS } from '@psv/fonts';
import { loadFontBytes } from '@psv/fonts/node'; // in the browser, fetch fontUrl(id) instead

// 1. Register the font bytes once. The engine opens them with fontkit and caches widths.
const fonts = createFontRegistry();
for (const id of FONT_IDS) fonts.register(id, loadFontBytes(id));
const engine = createLayoutEngine(fonts);

// 2. Describe the document, the sheet, the typography and where the instrument starts.
const input: LayoutInput = {
  doc: {
    paragraphs: [
      { align: 'CENTER', runs: [{ kind: 'text', text: 'COMPRAVENTA', bold: true }] },
      {
        runs: [
          { kind: 'text', text: 'En la ciudad de San Miguel, a las diez horas del día quince ' },
          { kind: 'text', text: 'de marzo de dos mil veintiséis, ante mí, ' },
          { kind: 'text', text: 'JUAN PÉREZ', bold: true },
          { kind: 'text', text: ', notario de este domicilio, comparecen los señores que ' },
          { kind: 'text', text: 'adelante se nombran.' },
        ],
      },
    ],
  },
  sheet: {
    widthMm: 216,
    heightMm: 330,
    sides: {
      FRENTE: { lineCount: 30, firstBaselineMm: 30, linePitchMm: 9.2, marginLeftMm: 35, marginRightMm: 20 },
      VUELTO: { lineCount: 30, firstBaselineMm: 30, linePitchMm: 9.2, marginLeftMm: 20, marginRightMm: 35 },
    },
  },
  typography: {
    family: 'SERIF',
    sizePt: 12,
    align: 'JUSTIFY',
    blankFill: 'DASHES',
    fillerMinMm: 3,
    dashChar: '-',
    minWordGapRatio: 1,
    maxWordGapRatio: 3,
    hyphenation: 'FORCED_ONLY',
    paragraphMode: 'CONTINUOUS',
  },
  start: { folio: 3, side: 'VUELTO', line: 28 },
  book: { firstFolio: 1, lastFolio: 25, voidFolios: [4] },
  reservedTail: 8,
};

// 3. Lay it out.
const result = engine.layout(input);

result.lines[0];
// { seq: 0, folio: 3, side: 'VUELTO', lineNo: 28, yMm: 278.4, xStartMm: 20, xEndMm: 181,
//   words: [{ text: 'COMPRAVENTA', xMm: …, widthMm: …, style: { fontId: 'liberation-serif-bold', sizePt: 12 } }],
//   leadingFiller: { fromMm: 20, toMm: …, kind: 'DASHES' }, filler: { fromMm: …, toMm: 181, kind: 'DASHES' },
//   justified: false, paragraphIndex: 0, isParagraphEnd: true,
//   src: { from: 0, to: 11 }, plainText: 'COMPRAVENTA' }
result.next; // first free line: folio 4 is void, so the text continues on folio 5
result.warnings; // [] here; see "Warnings"
result.outputHash; // sha256 of the canonical JSON of { lines, end, next }
```

## API

| Export | Purpose |
| --- | --- |
| `createFontRegistry()`, `register(id, bytes)` | Font bytes from `@psv/fonts`; each id once. |
| `createLayoutEngine(fonts)` | `layout(input)` → `LayoutResult`; `measure(text, style)` → width in mm. |
| `ENGINE_VERSION` | Stamped on every result; bumped when any output changes (spec 06). |
| `canonicalJson`, `sha256Hex` | The fingerprints used by `inputHash`/`outputHash` and frozen lines (ADR-0006). |
| `tokenizeDoc`, `breakParagraph`, `positionLine`, `placeLines`, `createMeasurer` | The pipeline steps, exported for tests and tools. |

## Result

- `lines`: one entry per line with its position, baseline `yMm`, area `xStartMm`–`xEndMm`, the
  placed `words` (segments when a word mixes styles), `filler`/`leadingFiller`, `justified`,
  `paragraphIndex`, `isParagraphEnd`, `src` (offsets in the normalized plain text, FR-LAY-08) and
  `plainText`. Lines past the end of the book have `virtual: true`.
- `end` (last line used, `null` for an empty document), `next` (first free line), `sidesUsed`
  (real sides only), `warnings`, `inputHash`, `outputHash`, `engineVersion`.

## Warnings

In a fixed order: per line `WORD_TOO_LONG` (split with "-", or overflowing with
`hyphenation: 'NONE'`) and `UNKNOWN_GLYPH` (once per character, measured as "?"), then
`INVADES_RESERVED_TAIL` (the text does not leave `reservedTail` usable lines before the end of the book for the signatures, DR-020; a warning only, and sheets added to a book being formed are not counted), then `BOOK_OUT_OF_SHEETS` (lines placed on virtual folios). An empty document gives
only `EMPTY_DOCUMENT`.

## Golden files

`test/golden/cases/*.input.json` → `*.output.json` (docs/06 §10): the canonical JSON of the full
result for 23 cases, laid out on the default sheet profile.

- `pnpm --filter @psv/layout-engine test:golden` compares (part of `pnpm -w verify` and CI).
- `CONFIRM_GOLDEN=1 pnpm --filter @psv/layout-engine golden:update` rewrites them
  (PowerShell: `$env:CONFIRM_GOLDEN=1` first). Review the diff, bump `ENGINE_VERSION` if the
  output changed, and record why in the ODD log.

## Performance

`pnpm --filter @psv/layout-engine bench` lays out 720 lines (30 sides) and fails when the median
exceeds 150 ms (NFR-PERF-01). It is not part of `verify`, because timings depend on the machine.

## Not yet

- `layoutPatch` (amendments) arrives in E09.
- `paragraphMode: 'NEW_LINE'` throws until open question OQ-027 is decided.
