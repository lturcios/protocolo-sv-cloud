// Golden files (E03-T11, docs/06 §10). Each `cases/NAME.input.json` is laid out with the default
// sheet profile and compared with `cases/NAME.output.json`: the canonical JSON of the complete
// LayoutResult, stored indented so a change reads as a diff. `test:golden` only compares;
// `golden:update` (CONFIRM_GOLDEN=1) rewrites the outputs, and the ODD log must say why.
//
// No `fs` here (the engine package is pure, ADR-0001): inputs come from import.meta.glob and
// outputs are checked and written by Vitest's toMatchFileSnapshot (written only with -u; in CI a
// missing output fails).
import type { Position, ResolvedDoc } from '@psv/domain';
import { FONT_IDS } from '@psv/fonts';
import { loadFontBytes } from '@psv/fonts/node';
import { describe, expect, it } from 'vitest';
import profile from '../../../../fixtures/sheet-profiles/protocolo-sv-default.json' with { type: 'json' };
import {
  canonicalJson,
  createFontRegistry,
  createLayoutEngine,
  type FlowBook,
  type LayoutInput,
  type SheetGeometry,
  type Typography,
} from '../../src/index.js';

/** A case file: only what differs from the defaults below. */
interface GoldenCase {
  readonly description: string;
  readonly doc: ResolvedDoc;
  readonly typography?: Partial<Typography>;
  readonly start?: Position;
  readonly book?: FlowBook;
  readonly reservedTail?: number;
}

/** Typography defaults of docs/06 §5. */
const DEFAULT_TYPOGRAPHY: Typography = {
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
};

// The provisional default profile (E00-T10/E06-T01 will replace it; the goldens then change
// with approval). Only the geometry is used.
const SHEET: SheetGeometry = {
  widthMm: profile.widthMm,
  heightMm: profile.heightMm,
  sides: profile.sides,
};

const cases = import.meta.glob<GoldenCase>('./cases/*.input.json', {
  eager: true,
  import: 'default',
});

const registry = createFontRegistry();
for (const id of FONT_IDS) registry.register(id, loadFontBytes(id));
const engine = createLayoutEngine(registry);

function inputOf(golden: GoldenCase): LayoutInput {
  const base: LayoutInput = {
    doc: golden.doc,
    sheet: SHEET,
    typography: { ...DEFAULT_TYPOGRAPHY, ...golden.typography },
    start: golden.start ?? { folio: 1, side: 'FRENTE', line: 1 },
    book: golden.book ?? { firstFolio: 1, lastFolio: 25, voidFolios: [] },
  };
  return golden.reservedTail === undefined ? base : { ...base, reservedTail: golden.reservedTail };
}

describe('golden files (docs/06 §10)', () => {
  const entries = Object.entries(cases).sort(([a], [b]) => (a < b ? -1 : 1));

  it('has the 15 minimum cases of spec §10', () => {
    expect(entries.length).toBeGreaterThanOrEqual(15);
  });

  it.each(entries)('%s', async (path, golden) => {
    const result = engine.layout(inputOf(golden));
    const canonical = canonicalJson(result);
    const stored = `${JSON.stringify(JSON.parse(canonical), null, 2)}\n`;
    // The indented form is only for reading: it parses back to the same canonical JSON.
    expect(canonicalJson(JSON.parse(stored))).toBe(canonical);
    await expect(stored).toMatchFileSnapshot(path.replace('.input.json', '.output.json'));
  });
});
