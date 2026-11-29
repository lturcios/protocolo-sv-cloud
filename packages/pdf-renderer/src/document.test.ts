import { FONT_IDS } from '@psv/fonts';
import { loadFontBytes } from '@psv/fonts/node';
import {
  breakParagraph,
  createFontRegistry,
  createMeasurer,
  tokenizeDoc,
} from '@psv/layout-engine';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  DOCUMENT_MARGIN_MM,
  LETTER,
  planDocument,
  renderDocument,
  type DocumentInput,
  type DrawOp,
  type TextOp,
} from './index.js';

const registry = createFontRegistry();
for (const id of FONT_IDS) registry.register(id, loadFontBytes(id));
const measurer = createMeasurer(registry);
const widthOf = (op: TextOp) => measurer.measure(op.text, { fontId: op.fontId, sizePt: op.sizePt });

const texts = (ops: readonly DrawOp[]) =>
  ops.filter((op): op is TextOp => op.kind === 'text').map((op) => op.text);

const LONG_TEXT =
  'El presente presupuesto comprende los derechos de registro, el impuesto de transferencia y los honorarios del notario por el otorgamiento de la escritura pública de compraventa, calculados con las tarifas vigentes a la fecha indicada. Los montos son de referencia y pueden variar según la calificación del registrador y los documentos que se presenten.';

const sixtyRows = (): DocumentInput => ({
  fonts: loadFontBytes,
  header: ['Lic. Ana López, Notario', 'San Miguel, El Salvador'],
  blocks: [
    { kind: 'heading', text: 'PRESUPUESTO' },
    {
      kind: 'table',
      columns: [
        { title: 'Concepto', weight: 3 },
        { title: 'Fuente', weight: 2 },
        { title: 'Monto', weight: 1, align: 'RIGHT' },
      ],
      rows: Array.from({ length: 60 }, (_, i) => [`r${String(i + 1)}`, 'LR-020', '10.00']),
    },
  ],
});

describe('document mode on letter paper (E04-T07)', () => {
  it('S17: a 60-row table paginates on 2+ pages with the header row repeated', async () => {
    const plan = planDocument(sixtyRows());
    expect(plan.pages.length).toBeGreaterThanOrEqual(2);
    const seen: string[] = [];
    for (const page of plan.pages) {
      const words = texts(page.ops);
      for (const title of ['Concepto', 'Fuente', 'Monto']) {
        expect(words.filter((w) => w === title)).toHaveLength(1);
      }
      seen.push(...words.filter((w) => /^r\d+$/u.test(w)));
    }
    expect(seen).toEqual(Array.from({ length: 60 }, (_, i) => `r${String(i + 1)}`));

    const pdf = await PDFDocument.load(await renderDocument(sixtyRows()));
    expect(pdf.getPageCount()).toBe(plan.pages.length);
    for (const page of pdf.getPages()) {
      expect(page.getWidth()).toBeCloseTo(612, 6);
      expect(page.getHeight()).toBeCloseTo(792, 6);
    }
  });

  it('repeats the page header on every page and numbers the pages', () => {
    const plan = planDocument(sixtyRows());
    const total = plan.pages.length;
    plan.pages.forEach((page, i) => {
      const line = texts(page.ops).join(' ');
      expect(line).toContain('Lic. Ana López, Notario');
      expect(line).toContain('San Miguel, El Salvador');
      expect(line).toContain(`Página ${String(i + 1)} de ${String(total)}`);
    });
  });

  it('S18: long text wraps to the width with the engine in LEFT mode, with no fill', () => {
    const plan = planDocument({
      fonts: loadFontBytes,
      blocks: [{ kind: 'paragraph', text: LONG_TEXT }],
    });
    const [page] = plan.pages;
    const ops = (page?.ops ?? []).filter((op): op is TextOp => op.kind === 'text');
    const footerY = Math.max(...ops.map((op) => op.yMm)); // "Página 1 de 1"
    const body = ops.filter((op) => op.yMm !== footerY);
    const right = LETTER.widthMm - DOCUMENT_MARGIN_MM;
    for (const op of body) {
      expect(op.xMm).toBeGreaterThanOrEqual(DOCUMENT_MARGIN_MM - 1e-9);
      expect(op.xMm + widthOf(op)).toBeLessThanOrEqual(right + 1e-6);
      expect(op.text).not.toMatch(/^-+$/u); // no blank fill
    }
    const baselines = [...new Set(body.map((op) => op.yMm))];
    // Same breaks as the engine at the usable width.
    const paragraph = tokenizeDoc({ paragraphs: [{ runs: [{ kind: 'text', text: LONG_TEXT }] }] })
      .paragraphs[0];
    if (paragraph === undefined) throw new Error('no paragraph');
    const engine = breakParagraph(paragraph, {
      measurer,
      family: 'SERIF',
      sizePt: 11,
      usableWidthMm: right - DOCUMENT_MARGIN_MM,
      hyphenation: 'FORCED_ONLY',
    });
    expect(engine.lines.length).toBeGreaterThan(1);
    expect(baselines).toHaveLength(engine.lines.length);
    // LEFT: every line starts at the left margin; the words keep their order.
    for (const y of baselines) {
      expect(Math.min(...body.filter((op) => op.yMm === y).map((op) => op.xMm))).toBeCloseTo(
        DOCUMENT_MARGIN_MM,
        9,
      );
    }
    expect(body.map((op) => op.text).join(' ')).toBe(LONG_TEXT);
  });

  it('right-aligns a RIGHT column at the cell edge', () => {
    const plan = planDocument(sixtyRows());
    const amounts = (plan.pages[0]?.ops ?? []).filter(
      (op): op is TextOp => op.kind === 'text' && op.text === '10.00',
    );
    const ends = new Set(amounts.map((op) => (op.xMm + widthOf(op)).toFixed(6)));
    expect(amounts.length).toBeGreaterThan(1);
    expect(ends.size).toBe(1);
    expect(Number([...ends][0])).toBeLessThanOrEqual(LETTER.widthMm - DOCUMENT_MARGIN_MM);
    expect(Number([...ends][0])).toBeGreaterThan(LETTER.widthMm - DOCUMENT_MARGIN_MM - 3);
  });

  it('gives one page with header and footer for an empty document', () => {
    const plan = planDocument({ fonts: loadFontBytes, header: ['Índice del libro'] });
    expect(plan.pages).toHaveLength(1);
    expect(texts(plan.pages[0]?.ops ?? []).join(' ')).toBe('Índice del libro Página 1 de 1');
  });

  it('rejects a row with the wrong number of cells, a row taller than a page and a bad size', () => {
    const table = (rows: string[][]): DocumentInput => ({
      fonts: loadFontBytes,
      blocks: [{ kind: 'table', columns: [{ title: 'A' }, { title: 'B' }], rows }],
    });
    expect(() => planDocument(table([['solo uno']]))).toThrow(RangeError);
    expect(() => planDocument(table([[Array(900).fill('palabra').join(' '), 'x']]))).toThrow(
      RangeError,
    );
    expect(() => planDocument({ fonts: loadFontBytes, sizePt: 0 })).toThrow(RangeError);
  });

  it('renders the same bytes twice', async () => {
    expect(await renderDocument(sixtyRows())).toEqual(await renderDocument(sixtyRows()));
  });
});
