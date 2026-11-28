import { describe, expect, it } from 'vitest';
import {
  LINE_BREAK_CHAR,
  mapPlainToPm,
  mapPmToPlain,
  normalizeDoc,
  normalizeText,
  toPlainText,
  type ResolvedDoc,
  type Run,
} from '../index.js';

const t = (
  text: string,
  style: Omit<Extract<Run, { kind: 'text' }>, 'kind' | 'text'> = {},
): Run => ({
  kind: 'text',
  text,
  ...style,
});
const br: Run = { kind: 'break' };
const docOf = (...paragraphs: Run[][]): ResolvedDoc => ({
  paragraphs: paragraphs.map((runs) => ({ runs })),
});

describe('normalizeText (spec 06 §3)', () => {
  it('S20: collapses multiple spaces, tabs and NBSP into one space and trims', () => {
    expect(normalizeText('  Hola \t\u00A0 mundo   cruel  ')).toBe('Hola mundo cruel');
  });

  it('S20: keeps NBSP as content when keepNbsp is true', () => {
    expect(normalizeText('Art.\u00A017  de  la ley', { keepNbsp: true })).toBe(
      'Art.\u00A017 de la ley',
    );
    expect(normalizeText('\u00A0x\u00A0', { keepNbsp: true })).toBe('\u00A0x\u00A0');
  });

  it('treats the narrow and figure no-break spaces like NBSP', () => {
    expect(normalizeText('a\u202Fb\u2007c')).toBe('a b c');
  });

  it('turns line feeds and other control whitespace inside text into spaces', () => {
    expect(normalizeText('a\nb\r\nc\u2028d')).toBe('a b c d');
  });

  it('applies Unicode NFC', () => {
    expect(normalizeText('Jose\u0301')).toBe('José');
  });

  it('S21: upper uses es-SV (ñ → Ñ, á → Á)', () => {
    expect(normalizeText('ñandú en Cuscatlán', { upper: true })).toBe('ÑANDÚ EN CUSCATLÁN');
  });

  it('keeps typographic quotes and dashes as they are', () => {
    expect(normalizeText('«Sí» — “no” – ‘tal vez’')).toBe('«Sí» — “no” – ‘tal vez’');
  });
});

describe('normalizeDoc', () => {
  it('collapses spaces across runs keeping the first space with its run style', () => {
    const result = normalizeDoc(docOf([t('hola  ', { bold: true }), t('  mundo')]));
    expect(result.paragraphs[0]?.runs).toEqual([t('hola ', { bold: true }), t('mundo')]);
  });

  it('drops runs left empty and trims around forced breaks', () => {
    const result = normalizeDoc(docOf([t('  a  '), br, t('   '), t('  b ')]));
    expect(result.paragraphs[0]?.runs).toEqual([t('a'), br, t('b')]);
  });

  it('keeps consecutive breaks and breaks at the paragraph edges', () => {
    const result = normalizeDoc(docOf([br, t('a'), br, br, t('b'), br]));
    expect(result.paragraphs[0]?.runs).toEqual([br, t('a'), br, br, t('b'), br]);
  });

  it('upper-cases only the runs marked upper', () => {
    const result = normalizeDoc(docOf([t('señor ', { upper: true }), t('notario')]));
    expect(result.paragraphs[0]?.runs).toEqual([t('SEÑOR ', { upper: true }), t('notario')]);
  });

  it('keeps alignment and empty paragraphs', () => {
    const input: ResolvedDoc = {
      paragraphs: [{ align: 'CENTER', runs: [t(' TÍTULO ')] }, { runs: [] }],
    };
    expect(normalizeDoc(input)).toEqual({
      paragraphs: [{ align: 'CENTER', runs: [t('TÍTULO')] }, { runs: [] }],
    });
  });

  it('matches normalizeText for a paragraph with a single run', () => {
    const raw = '  Ante mí,\t\u00A0JOSE\u0301   ';
    const result = normalizeDoc(docOf([t(raw)]));
    expect(result.paragraphs[0]?.runs).toEqual([t(normalizeText(raw))]);
  });
});

describe('toPlainText', () => {
  // ProseMirror positions: p0 opens at 0, "hola   mundo" spans 1..13, closes → p1 at 14;
  // p1 is empty (content at 15) → p2 at 16; "a"@17, hardBreak@18, "b"@19, end 20; size 21.
  const raw = docOf([t('hola   mundo')], [], [t('a'), br, t('b')]);
  const plain = toPlainText(raw);

  it('joins paragraphs with \\n and represents forced breaks with U+2028', () => {
    expect(LINE_BREAK_CHAR).toBe('\u2028');
    expect(plain.text).toBe('hola mundo\n\na\u2028b');
    expect(plain.pmSize).toBe(21);
  });

  it('equals the text of normalizeDoc', () => {
    const normalized = normalizeDoc(raw);
    const fromRuns = normalized.paragraphs
      .map((p) => p.runs.map((r) => (r.kind === 'break' ? LINE_BREAK_CHAR : r.text)).join(''))
      .join('\n');
    expect(plain.text).toBe(fromRuns);
  });

  it('maps plain offsets to ProseMirror positions', () => {
    const expected = [1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 15, 17, 18, 19, 20];
    expect(expected.map((_, o) => mapPlainToPm(plain, o))).toEqual(expected);
  });

  it('maps ProseMirror positions to plain offsets', () => {
    expect(mapPmToPlain(plain, 0)).toBe(0); // before the first paragraph
    expect(mapPmToPlain(plain, 1)).toBe(0);
    expect(mapPmToPlain(plain, 6)).toBe(5); // inside the collapsed spaces → next char
    expect(mapPmToPlain(plain, 13)).toBe(10); // end of the first paragraph
    expect(mapPmToPlain(plain, 14)).toBe(11); // between paragraphs → next paragraph
    expect(mapPmToPlain(plain, 16)).toBe(12);
    expect(mapPmToPlain(plain, 18)).toBe(13); // before the hard break
    expect(mapPmToPlain(plain, 21)).toBe(15); // end of the document
  });

  it('rounds an offset inside an upper-case expansion (ß → SS) down to its source', () => {
    const expanded = toPlainText(docOf([t('aß', { upper: true })]));
    expect(expanded.text).toBe('ASS');
    expect(mapPlainToPm(expanded, 1)).toBe(2);
    expect(mapPlainToPm(expanded, 2)).toBe(2);
    expect(mapPmToPlain(expanded, 2)).toBe(1);
    expect(mapPlainToPm(expanded, 3)).toBe(3);
  });

  it('handles an empty document', () => {
    const empty = toPlainText({ paragraphs: [] });
    expect(empty.text).toBe('');
    expect(mapPlainToPm(empty, 0)).toBe(0);
    expect(mapPmToPlain(empty, 0)).toBe(0);
  });

  it('rejects offsets and positions out of range', () => {
    expect(() => mapPlainToPm(plain, -1)).toThrow(RangeError);
    expect(() => mapPlainToPm(plain, 16)).toThrow(RangeError);
    expect(() => mapPlainToPm(plain, 1.5)).toThrow(RangeError);
    expect(() => mapPmToPlain(plain, 22)).toThrow(RangeError);
    expect(() => mapPmToPlain(plain, -1)).toThrow(RangeError);
  });
});
