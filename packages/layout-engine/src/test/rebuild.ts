// Test-only helper (excluded from the build): rebuilds the plain text from laid-out lines.
import { LINE_BREAK_CHAR } from '@psv/domain';
import type { LaidOutLine } from '../index.js';

const NEWLINE = String.fromCharCode(10);

/**
 * Spec 06 §7.1: plainText of the lines of a paragraph joined by a space, or LINE_BREAK_CHAR after
 * a forced break; a forced-split fragment loses its hyphen and continues without a space;
 * paragraphs are joined by a newline. Throws when what lies between two lines in the plain text
 * is not exactly one of those separators.
 */
export function rebuildPlainText(lines: readonly LaidOutLine[], plain: string): string {
  let out = '';
  lines.forEach((line, i) => {
    const previous = lines[i - 1];
    if (previous !== undefined) {
      const between = plain.slice(previous.src.to, line.src.from);
      const split = previous.words.at(-1)?.hyphenated === true;
      let separator: string;
      if (previous.paragraphIndex !== line.paragraphIndex) separator = NEWLINE;
      else if (between === LINE_BREAK_CHAR) separator = LINE_BREAK_CHAR;
      else if (split) separator = '';
      else separator = ' ';
      if (between !== separator) {
        throw new Error(
          `line ${String(line.seq)}: unexpected separator ${JSON.stringify(between)}`,
        );
      }
      if (split) out = out.slice(0, -1);
      out += separator;
    }
    out += line.plainText;
  });
  return out;
}
