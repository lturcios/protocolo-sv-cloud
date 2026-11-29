# Changelog — @psv/layout-engine

Every change to the layout output bumps `ENGINE_VERSION` (docs/06: patch = fix without golden
changes; minor = output change behind new optional parameters; major = output change with
existing parameters) and regenerates the golden files with approval.

## 1.0.0 — 2026-11-29 (epic E03)

First version of the deterministic layout engine (docs/06-LAYOUT-ENGINE-SPEC.md, ADR-0001).

- `createLayoutEngine(fonts).layout(input)` → `LayoutResult`: lines with folio, side, line,
  baseline, area, placed words (segments for mixed styles), blank fill, `src` offsets and
  `plainText`; `end`, `next`, `sidesUsed`, warnings, `inputHash` and `outputHash`.
- Fingerprints: `canonicalJson`, pure synchronous SHA-256 (`sha256Hex`, incremental `Sha256`)
  and `canonicalSha256Hex`; numbers rounded to 4 decimals.
- Fonts: `createFontRegistry` over the bytes of `@psv/fonts` (Liberation 2.1.5), opened with
  fontkit 2.0.4; widths are sums of glyph advances without shaping (no kerning, no ligatures);
  missing glyphs measured as "?" (UNKNOWN_GLYPH); width cache.
- Tokenization on the normalization of `@psv/domain`: words with style segments, forced breaks.
- Greedy line breaking in integer font units, each line with the width of its own side;
  forced split of over-long words with "-" (WORD_TOO_LONG).
- Justification with the exact right edge and `maxWordGapRatio`; LEFT; CENTER with symmetric
  fill (DR-041); blank fill DASHES/LINE/NONE with `fillerMinMm` (DR-040).
- Folio and side flow on `nextPosition` of `@psv/domain`: void folios skipped, virtual folios
  past the end (BOOK_OUT_OF_SHEETS), reserved signature lines (INVADES_RESERVED_TAIL, DR-020).
- Quality: 8 invariant properties (500 cases each, including the browser build of fontkit),
  23 golden cases with guarded update, NFR-PERF-01 benchmark (720 lines: median 107–158 ms on the development laptop depending on
  the load of other programs, under the 150 ms budget in 5 of 6 independent runs).

Known limits: `layoutPatch` (amendments) arrives in E09; `paragraphMode: 'NEW_LINE'` waits for
OQ-027; the default sheet profile is provisional until the paper is measured (E00-T10, E06-T01).
