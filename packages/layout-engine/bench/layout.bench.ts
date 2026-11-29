// NFR-PERF-01 benchmark (E03-T12, spec 06 §9): 30 sides = 720 lines of the default profile must
// lay out with a median ≤ 150 ms. Run: pnpm --filter @psv/layout-engine bench.
// The median of SAMPLES warm runs is the figure; the first (cold-cache) run is reported apart.
import type { ResolvedDoc } from '@psv/domain';
import { FONT_IDS } from '@psv/fonts';
import { loadFontBytes } from '@psv/fonts/node';
import { expect, it } from 'vitest';
import profile from '../../../fixtures/sheet-profiles/protocolo-sv-default.json' with { type: 'json' };
import { createFontRegistry, createLayoutEngine, type LayoutInput } from '../src/index.js';

const TARGET_LINES = 720;
const BUDGET_MS = 150;
const SAMPLES = 30;

const VOCABULARY = (
  'En la ciudad de San Miguel a las diez horas del día quince de marzo de dos mil veintiséis ' +
  'ante mí notario de este domicilio comparecen los señores que adelante se nombran quienes ' +
  'me piden que haga constar en esta escritura pública el contrato de compraventa siguiente ' +
  'el vendedor transfiere al comprador el inmueble descrito en la cláusula primera libre de ' +
  'todo gravamen por el precio convenido que declara recibido a su entera satisfacción'
).split(' ');

const fonts = createFontRegistry();
for (const id of FONT_IDS) fonts.register(id, loadFontBytes(id));

const sheet = { widthMm: profile.widthMm, heightMm: profile.heightMm, sides: profile.sides };

/** Paragraphs of ~60 words with some bold words, `words` words in total. */
function documentOf(words: number): ResolvedDoc {
  const paragraphs: ResolvedDoc['paragraphs'][number][] = [];
  for (let start = 0; start < words; start += 60) {
    const runs = [];
    for (let i = start; i < Math.min(words, start + 60); i++) {
      const word = VOCABULARY[i % VOCABULARY.length] ?? 'notario';
      runs.push({
        kind: 'text' as const,
        text: `${word} `,
        ...(i % 17 === 0 ? { bold: true } : {}),
      });
    }
    paragraphs.push({ runs });
  }
  return { paragraphs };
}

const inputOf = (words: number): LayoutInput => ({
  doc: documentOf(words),
  sheet,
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
  start: { folio: 1, side: 'FRENTE', line: 1 },
  book: { firstFolio: 1, lastFolio: 50, voidFolios: [] },
});

it(`lays out ${String(TARGET_LINES)} lines (30 sides) with a median ≤ ${String(BUDGET_MS)} ms`, () => {
  // Smallest word count that fills exactly TARGET_LINES lines (lines grow with words).
  const setup = createLayoutEngine(fonts);
  let low = 1;
  let high = 20_000;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (setup.layout(inputOf(mid)).lines.length < TARGET_LINES) low = mid + 1;
    else high = mid;
  }
  const input = inputOf(low);

  const engine = createLayoutEngine(fonts); // fresh width cache for the cold run
  let started = performance.now();
  const first = engine.layout(input);
  const coldMs = performance.now() - started;
  expect(first.lines).toHaveLength(TARGET_LINES);

  const times: number[] = [];
  for (let i = 0; i < SAMPLES; i++) {
    started = performance.now();
    engine.layout(input);
    times.push(performance.now() - started);
  }
  times.sort((a, b) => a - b);
  const at = (q: number) =>
    times[Math.min(times.length - 1, Math.floor(q * times.length))] ?? Number.NaN;
  const median = (at(0.5) + (times[Math.floor((times.length - 1) / 2)] ?? Number.NaN)) / 2;
  console.log(
    `[bench] ${String(TARGET_LINES)} lines, ${String(low)} words: median ${median.toFixed(1)} ms · ` +
      `min ${at(0).toFixed(1)} · p90 ${at(0.9).toFixed(1)} · cold ${coldMs.toFixed(1)} ms (${String(SAMPLES)} samples)`,
  );
  expect(median).toBeLessThanOrEqual(BUDGET_MS);
}, 600_000);
