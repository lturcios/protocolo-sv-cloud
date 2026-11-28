/**
 * ProseMirror JSON → `ResolvedDoc` (spec 06 §3). Structural only: text is copied raw, 1:1 with
 * the ProseMirror nodes, so ProseMirror positions can be derived from the result
 * (`toPlainText`). Normalization is `normalizeDoc` / `toPlainText`.
 *
 * Supported: `doc`, `paragraph` (attrs.textAlign justify/left/center), `text` (marks bold,
 * italic, underline, upper) and `hardBreak`. Anything else, including unresolved `variable` /
 * `conditional` nodes, throws `DomainError('PSV-INSTR-010', { type, path })`. Details never
 * carry document text (docs/11).
 */
import { DomainError } from '../errors.js';

export interface TextRun {
  kind: 'text';
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  upper?: boolean;
}

/** A `break` is a forced line break (Shift+Enter). */
export type Run = TextRun | { kind: 'break' };

export type ParagraphAlign = 'JUSTIFY' | 'LEFT' | 'CENTER';

export interface Paragraph {
  align?: ParagraphAlign;
  runs: Run[];
}

export interface ResolvedDoc {
  paragraphs: Paragraph[];
}

const ALIGNS: Readonly<Record<string, ParagraphAlign>> = {
  justify: 'JUSTIFY',
  left: 'LEFT',
  center: 'CENTER',
};
const MARKS = ['bold', 'italic', 'underline', 'upper'] as const;
type MarkName = (typeof MARKS)[number];

type JsonObject = Record<string, unknown>;

const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Identifier-like names only, so details never echo arbitrary input. */
const safeName = (value: unknown): string =>
  typeof value === 'string' && /^[A-Za-z][\w-]{0,31}$/.test(value) ? value : 'unknown';

const typeOf = (node: unknown): string => (isObject(node) ? safeName(node.type) : 'unknown');

function fail(type: string, path: string): never {
  throw new DomainError('PSV-INSTR-010', { type, path });
}

const childPath = (path: string, index: number): string =>
  `${path === '' ? '' : `${path}.`}content[${String(index)}]`;

function contentOf(node: JsonObject, path: string): unknown[] {
  if (node.content === undefined) return [];
  if (!Array.isArray(node.content)) fail(typeOf(node), path);
  return node.content;
}

function toRun(node: unknown, path: string): Run {
  const type = typeOf(node);
  if (!isObject(node)) fail(type, path);
  if (type === 'hardBreak') return { kind: 'break' };
  if (type !== 'text') fail(type, path);
  if (typeof node.text !== 'string') fail(type, path);

  const run: TextRun = { kind: 'text', text: node.text };
  const marks = node.marks ?? [];
  if (!Array.isArray(marks)) fail(type, path);
  for (const mark of marks) {
    const name = typeOf(mark);
    if (!(MARKS as readonly string[]).includes(name)) fail(`mark:${name}`, path);
    run[name as MarkName] = true;
  }
  return run;
}

function toParagraph(node: unknown, path: string): Paragraph {
  const type = typeOf(node);
  if (!isObject(node) || type !== 'paragraph') fail(type, path);

  const paragraph: Paragraph = {
    runs: contentOf(node, path).map((child, i) => toRun(child, childPath(path, i))),
  };
  const textAlign = isObject(node.attrs) ? node.attrs.textAlign : undefined;
  if (textAlign !== undefined && textAlign !== null) {
    // Own keys only: 'constructor' or 'toString' must not resolve to inherited members.
    const align =
      typeof textAlign === 'string' && Object.hasOwn(ALIGNS, textAlign)
        ? ALIGNS[textAlign]
        : undefined;
    if (align === undefined) fail(`align:${safeName(textAlign)}`, path);
    return { align, ...paragraph };
  }
  return paragraph;
}

export function pmToResolvedDoc(pm: unknown): ResolvedDoc {
  if (!isObject(pm) || pm.type !== 'doc') fail(typeOf(pm), '');
  return {
    paragraphs: contentOf(pm, '').map((node, i) => toParagraph(node, childPath('', i))),
  };
}
