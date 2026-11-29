// E03-T10: the 8 invariants of spec 06 §7 on complete layouts (numRuns 500; fast-check prints the
// seed of any failure, and FC_SEED reproduces it).
import {
  nextPosition,
  toPlainText,
  type BookLayout,
  type Paragraph,
  type Position,
  type ResolvedDoc,
  type Run,
} from '@psv/domain';
import { FONT_IDS } from '@psv/fonts';
import { loadFontBytes } from '@psv/fonts/node';
import fc from 'fast-check';
import { describe, expect, inject, it } from 'vitest';
import {
  canonicalJson,
  createFontRegistry,
  createLayoutEngine,
  openFontkit,
  type FontkitFont,
  type LayoutInput,
  type LayoutResult,
  type OpenFont,
  type SheetGeometry,
  type SideGeometry,
  type Typography,
} from './index.js';
import { rebuildPlainText } from './test/rebuild.js';

function engineWith(openFont: OpenFont) {
  const registry = createFontRegistry({ openFont });
  for (const id of FONT_IDS) registry.register(id, loadFontBytes(id));
  return createLayoutEngine(registry);
}

// The browser build of fontkit, loaded by path (the package exports only pick it in browsers),
// so determinism between Node and the browser code path is checked in every case (§7.5).
const browserBuild = '../node_modules/fontkit/dist/browser-module.mjs';
const { create: createInBrowser } = (await import(browserBuild)) as {
  create: (bytes: Uint8Array) => FontkitFont;
};
const engine = engineWith(openFontkit);
const browserEngine = engineWith((bytes) => createInBrowser(bytes));

const RUNS = { numRuns: 500, seed: inject('fcSeed') };

// --- Generators -------------------------------------------------------------------------------

const SPANISH = [
  'notario',
  'señor',
  'compareciente',
  'número',
  'año',
  'dólares',
  'escritura',
  'pública',
  'artículo',
  'código',
  'María',
  'José',
  'Ñuño',
  'otorgamiento',
  'también',
  'sí',
  'él',
  'de',
  'la',
  'el',
  'y',
  'que',
  'en',
  'a',
  'los',
  'por',
  'con',
  'del',
  'su',
  '¿Acepta?',
  '¡Sí!',
  '«dice»',
  '“Pérez”',
  '(uno)',
  '1,234.56',
  '—',
  'veintiséis',
  'pingüino',
  'Ü',
  'vigésimo-primero',
];
const letters = fc.constantFrom(...'abcdefghijklmnopqrstuvwxyzáéíóúñüÁÉÍÓÚÑ.,;:¿?¡!'.split(''));
// Hard cases found by layout-qa (E03-T13): combining marks (also right after spaces), emoji,
// no-break spaces and tabs inside the text.
const C = (...codes: number[]) => String.fromCharCode(...codes);
const tricky = fc.constantFrom(
  'a',
  'n',
  C(0x301),
  C(0x308),
  'e' + C(0x301),
  ' ' + C(0x301),
  '  ' + C(0x327),
  '😀',
  '👍🏽',
  'ﬁ',
  C(0xa0),
  C(0x202f),
  C(9),
);
const wordArb = fc.oneof(
  { weight: 8, arbitrary: fc.constantFrom(...SPANISH) },
  { weight: 3, arbitrary: fc.string({ unit: letters, minLength: 1, maxLength: 14 }) },
  { weight: 1, arbitrary: fc.string({ unit: letters, minLength: 30, maxLength: 90 }) },
  { weight: 2, arbitrary: fc.string({ unit: tricky, minLength: 1, maxLength: 8 }) },
);
const runArb: fc.Arbitrary<Run> = fc.oneof(
  { weight: 1, arbitrary: fc.constant<Run>({ kind: 'break' }) },
  {
    weight: 7,
    arbitrary: fc
      .record({
        words: fc.array(wordArb, { minLength: 1, maxLength: 14 }),
        bold: fc.boolean(),
        italic: fc.boolean(),
        underline: fc.boolean(),
        upper: fc.boolean(),
      })
      .map(({ words, ...marks }): Run => ({ kind: 'text', text: `${words.join(' ')} `, ...marks })),
  },
);
const paragraphArb: fc.Arbitrary<Paragraph> = fc
  .record({
    align: fc.constantFrom<Paragraph['align'] | undefined>(
      undefined,
      undefined,
      'JUSTIFY',
      'LEFT',
      'CENTER',
    ),
    runs: fc.array(runArb, { maxLength: 5 }),
  })
  .map(({ align, runs }) => (align === undefined ? { runs } : { align, runs }));
const docArb = fc
  .array(paragraphArb, { minLength: 1, maxLength: 4 })
  .map((paragraphs): ResolvedDoc => ({ paragraphs }));

const sideArb = (widthMm: number): fc.Arbitrary<SideGeometry> =>
  fc
    .record({
      lineCount: fc.integer({ min: 1, max: 30 }),
      firstBaselineMm: fc.integer({ min: 200, max: 400 }).map((n) => n / 10),
      linePitchMm: fc.integer({ min: 60, max: 100 }).map((n) => n / 10),
      marginLeftMm: fc.integer({ min: 1000, max: 4500 }).map((n) => n / 100),
      marginRightMm: fc.integer({ min: 1000, max: 4500 }).map((n) => n / 100),
      exact: fc.boolean(),
    })
    .filter(({ marginLeftMm, marginRightMm }) => widthMm - marginLeftMm - marginRightMm >= 40)
    .map(({ exact, ...side }) =>
      exact
        ? {
            ...side,
            baselinesMm: Array.from(
              { length: side.lineCount },
              (_, i) =>
                Math.round((side.firstBaselineMm + i * side.linePitchMm + (i % 3) * 0.05) * 1e4) /
                1e4,
            ),
          }
        : side,
    );
const sheetArb: fc.Arbitrary<SheetGeometry> = fc
  .integer({ min: 180, max: 230 })
  .chain((widthMm) =>
    fc
      .record({ FRENTE: sideArb(widthMm), VUELTO: sideArb(widthMm) })
      .map((sides) => ({ widthMm, heightMm: 330, sides })),
  );
const typographyArb: fc.Arbitrary<Typography> = fc.record({
  family: fc.constantFrom('MONO', 'SERIF', 'SANS'),
  sizePt: fc.integer({ min: 16, max: 32 }).map((half) => half / 2),
  align: fc.constantFrom('JUSTIFY', 'LEFT'),
  blankFill: fc.constantFrom('DASHES', 'LINE', 'NONE'),
  fillerMinMm: fc.integer({ min: 1, max: 6 }),
  dashChar: fc.constant('-'),
  minWordGapRatio: fc.constant(1),
  maxWordGapRatio: fc.integer({ min: 15, max: 50 }).map((n) => n / 10),
  hyphenation: fc.constantFrom('FORCED_ONLY', 'NONE'),
  paragraphMode: fc.constant('CONTINUOUS'),
  keepNbsp: fc.boolean(),
});

/** Book with random void folios and a random usable start. */
const inputArb: fc.Arbitrary<LayoutInput> = fc
  .record({
    doc: docArb,
    sheet: sheetArb,
    typography: typographyArb,
    firstFolio: fc.integer({ min: 1, max: 5 }),
    sheets: fc.integer({ min: 1, max: 6 }),
    voidMask: fc.array(fc.boolean(), { minLength: 6, maxLength: 6 }),
    startPick: fc.nat(),
    reservedTail: fc.integer({ min: 0, max: 10 }),
  })
  .filter(({ sheets, voidMask }) => voidMask.slice(0, sheets).some((isVoid) => !isVoid))
  .map(({ doc, sheet, typography, firstFolio, sheets, voidMask, startPick, reservedTail }) => {
    const lastFolio = firstFolio + sheets - 1;
    const voidFolios = voidMask
      .slice(0, sheets)
      .flatMap((isVoid, i) => (isVoid ? [firstFolio + i] : []));
    const usable: Position[] = [];
    for (let folio = firstFolio; folio <= lastFolio; folio++) {
      if (voidFolios.includes(folio)) continue;
      for (const side of ['FRENTE', 'VUELTO'] as const) {
        for (let line = 1; line <= sheet.sides[side].lineCount; line++)
          usable.push({ folio, side, line });
      }
    }
    const start = usable[startPick % usable.length] ?? {
      folio: firstFolio,
      side: 'FRENTE',
      line: 1,
    };
    return {
      doc,
      sheet,
      typography,
      start,
      book: { firstFolio, lastFolio, voidFolios },
      reservedTail,
    };
  });

const bookOf = (input: LayoutInput): BookLayout => ({
  ...input.book,
  lineCount: {
    FRENTE: input.sheet.sides.FRENTE.lineCount,
    VUELTO: input.sheet.sides.VUELTO.lineCount,
  },
});
const position = (line: { folio: number; side: Position['side']; lineNo: number }): Position => ({
  folio: line.folio,
  side: line.side,
  line: line.lineNo,
});

// --- The 8 invariants (spec 06 §7) -------------------------------------------------------------

describe('layout invariants (E03-T10, spec 06 §7)', () => {
  it('§7.1 conservation: the lines rebuild the normalized text of the document', () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const plain = toPlainText(
          input.doc,
          input.typography.keepNbsp === true ? { keepNbsp: true } : {},
        ).text;
        const { lines } = engine.layout(input);
        expect(rebuildPlainText(lines, plain)).toBe(plain);
      }),
      RUNS,
    );
  });

  it('§7.2 width: every word ends by xEndMm + 1e-3 (except WORD_TOO_LONG with NONE)', () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const result = engine.layout(input);
        const overflowing = new Set(
          input.typography.hyphenation === 'NONE'
            ? result.warnings.flatMap((warning) =>
                warning.code === 'WORD_TOO_LONG' ? [canonicalJson(warning.at)] : [],
              )
            : [],
        );
        for (const line of result.lines) {
          if (overflowing.has(canonicalJson(position(line)))) continue;
          const end = Math.max(line.xStartMm, ...line.words.map((word) => word.xMm + word.widthMm));
          expect(end).toBeLessThanOrEqual(line.xEndMm + 1e-3);
        }
      }),
      RUNS,
    );
  });

  it('§7.3 order: words of a line grow strictly and never overlap', () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        for (const line of engine.layout(input).lines) {
          line.words.forEach((word, i) => {
            const next = line.words[i + 1];
            if (next === undefined) return;
            expect(next.xMm).toBeGreaterThan(word.xMm);
            expect(next.xMm).toBeGreaterThanOrEqual(word.xMm + word.widthMm);
          });
        }
      }),
      RUNS,
    );
  });

  it('§7.4 continuity: consecutive lines follow nextPosition (virtual lines only after the book)', () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const book = bookOf(input);
        const { lines } = engine.layout(input);
        if (lines[0] !== undefined) expect(position(lines[0])).toEqual(input.start);
        lines.forEach((line, i) => {
          const previous = lines[i - 1];
          if (previous === undefined) return;
          if (previous.virtual === true) {
            expect(line.virtual).toBe(true);
          } else if (line.virtual === true) {
            expect(nextPosition(position(previous), book)).toBeNull();
            expect(line.folio).toBe(input.book.lastFolio + 1);
          } else {
            expect(position(line)).toEqual(nextPosition(position(previous), book));
          }
        });
      }),
      RUNS,
    );
  });

  it('§7.5 determinism: identical canonical output twice, and with the browser build of fontkit', () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const first = canonicalJson(engine.layout(input));
        expect(canonicalJson(engine.layout(input))).toBe(first);
        expect(canonicalJson(browserEngine.layout(input))).toBe(first);
      }),
      RUNS,
    );
  });

  it('§7.6 monotonicity: text added at the end never changes the earlier lines', () => {
    const extraArb = fc.record({
      words: fc.array(wordArb, { minLength: 1, maxLength: 20 }),
      asNewParagraph: fc.boolean(),
    });
    fc.assert(
      fc.property(inputArb, extraArb, (input, { words, asNewParagraph }) => {
        const extra: Run = { kind: 'text', text: ` ${words.join(' ')}` };
        const paragraphs = [...input.doc.paragraphs];
        const last = paragraphs.at(-1);
        if (asNewParagraph || last === undefined) paragraphs.push({ runs: [extra] });
        else paragraphs[paragraphs.length - 1] = { ...last, runs: [...last.runs, extra] };
        const before = engine.layout(input).lines;
        const after = engine.layout({ ...input, doc: { paragraphs } }).lines;
        // All lines but the last one of the original are unchanged.
        for (const line of before.slice(0, -1))
          expect(canonicalJson(after[line.seq])).toBe(canonicalJson(line));
      }),
      RUNS,
    );
  });

  it('§7.7 justification: justified lines end at xEndMm ± 1e-4, in fact exactly (§6.3)', () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        for (const line of engine.layout(input).lines.filter((candidate) => candidate.justified)) {
          const last = line.words.at(-1);
          const end = (last?.xMm ?? 0) + (last?.widthMm ?? 0);
          expect(Math.abs(end - line.xEndMm)).toBeLessThanOrEqual(1e-4);
          // §6.3: the last word ends exactly at xEnd (the 4-decimal value), not just within 1e-4.
          expect(Math.abs(end - Math.round(line.xEndMm * 1e4) / 1e4)).toBeLessThanOrEqual(1e-9);
          // §6.3: every gap is its natural space (style of the previous word) plus the same extra.
          const extras = line.words.slice(0, -1).map((word, i) => {
            const next = line.words[i + 1];
            const style = word.segments?.at(-1)?.style ?? word.style;
            const space = engine.measure(' ', { fontId: style.fontId, sizePt: style.sizePt });
            return (next?.xMm ?? 0) - (word.xMm + word.widthMm) - space;
          });
          for (const extra of extras)
            expect(Math.abs(extra - (extras[0] ?? 0))).toBeLessThanOrEqual(3e-4);
        }
      }),
      RUNS,
    );
  });

  it('§7.8 no void folios: no line falls on a folio of voidFolios', () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const result: LayoutResult = engine.layout(input);
        for (const line of result.lines) expect(input.book.voidFolios).not.toContain(line.folio);
        for (const side of result.sidesUsed)
          expect(input.book.voidFolios).not.toContain(side.folio);
      }),
      RUNS,
    );
  });
});
