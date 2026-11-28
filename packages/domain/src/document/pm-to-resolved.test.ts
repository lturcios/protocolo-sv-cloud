import { describe, expect, it } from 'vitest';
import { DomainError, pmToResolvedDoc } from '../index.js';

const text = (value: string, ...marks: string[]) => ({
  type: 'text',
  text: value,
  ...(marks.length > 0 ? { marks: marks.map((type) => ({ type })) } : {}),
});
const paragraph = (...content: unknown[]) => ({ type: 'paragraph', content });
const doc = (...content: unknown[]) => ({ type: 'doc', content });

const expectInstr010 = (input: unknown, details: Record<string, unknown>) => {
  try {
    pmToResolvedDoc(input);
  } catch (error) {
    expect(error).toBeInstanceOf(DomainError);
    expect((error as DomainError).code).toBe('PSV-INSTR-010');
    expect((error as DomainError).details).toEqual(details);
    return;
  }
  throw new Error('expected PSV-INSTR-010');
};

describe('pmToResolvedDoc', () => {
  it('maps paragraphs, text runs with marks and hard breaks without normalizing text', () => {
    const input = doc(
      paragraph(text('Hola  ', 'bold'), text('mundo', 'italic', 'underline', 'upper')),
      paragraph(text('a'), { type: 'hardBreak' }, text('\tb')),
    );
    expect(pmToResolvedDoc(input)).toEqual({
      paragraphs: [
        {
          runs: [
            { kind: 'text', text: 'Hola  ', bold: true },
            { kind: 'text', text: 'mundo', italic: true, underline: true, upper: true },
          ],
        },
        {
          runs: [{ kind: 'text', text: 'a' }, { kind: 'break' }, { kind: 'text', text: '\tb' }],
        },
      ],
    });
  });

  it('accepts empty documents and empty paragraphs', () => {
    expect(pmToResolvedDoc({ type: 'doc' })).toEqual({ paragraphs: [] });
    expect(pmToResolvedDoc(doc({ type: 'paragraph' }))).toEqual({ paragraphs: [{ runs: [] }] });
  });

  it('reads alignment from attrs.textAlign (TipTap convention)', () => {
    const aligned = (textAlign: unknown) =>
      pmToResolvedDoc(doc({ type: 'paragraph', attrs: { textAlign }, content: [text('x')] }))
        .paragraphs[0]?.align;
    expect(aligned('justify')).toBe('JUSTIFY');
    expect(aligned('left')).toBe('LEFT');
    expect(aligned('center')).toBe('CENTER');
    expect(aligned(null)).toBeUndefined();
  });

  it('S23: rejects an unsupported node such as table with PSV-INSTR-010', () => {
    expectInstr010(doc({ type: 'table', content: [] }), { type: 'table', path: 'content[0]' });
  });

  it('rejects unresolved template nodes and unknown inline nodes', () => {
    expectInstr010(doc(paragraph(text('a'), { type: 'variable', attrs: { name: 'x' } })), {
      type: 'variable',
      path: 'content[0].content[1]',
    });
    expectInstr010(doc(paragraph({ type: 'image' })), {
      type: 'image',
      path: 'content[0].content[0]',
    });
  });

  it('rejects unknown marks and unsupported alignments', () => {
    expectInstr010(doc(paragraph(text('a', 'link'))), {
      type: 'mark:link',
      path: 'content[0].content[0]',
    });
    expectInstr010(
      doc({ type: 'paragraph', attrs: { textAlign: 'right' }, content: [text('a')] }),
      { type: 'align:right', path: 'content[0]' },
    );
  });

  it.each(['constructor', 'toString', '__proto__'])(
    'rejects the inherited object key %j as alignment',
    (textAlign) => {
      expectInstr010(
        doc({ type: 'paragraph', attrs: { textAlign }, content: [text('a')] }),
        // '__proto__' is not identifier-like for safeName, so it is reported as unknown.
        { type: `align:${textAlign === '__proto__' ? 'unknown' : textAlign}`, path: 'content[0]' },
      );
    },
  );

  it('rejects malformed input without echoing its text', () => {
    expectInstr010(null, { type: 'unknown', path: '' });
    expectInstr010({ type: 'paragraph' }, { type: 'paragraph', path: '' });
    expectInstr010(doc(paragraph({ type: 'text', text: 42 })), {
      type: 'text',
      path: 'content[0].content[0]',
    });
    expectInstr010(doc('oops'), { type: 'unknown', path: 'content[0]' });
    expectInstr010({ type: 'doc', content: 'x' }, { type: 'doc', path: '' });
  });
});
