#!/usr/bin/env node
// Validates real DUI numbers against @psv/domain (DR-060) without exposing them.
// The file must live OUTSIDE the repository: one DUI per line, blank lines and # comments ignored.
// Prints only the position and the verdict of each line, never the number (docs/11).
// Usage: pnpm check:duis <path-outside-the-repo>
import { readFileSync } from 'node:fs';
import { relative, resolve, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { duiIssue, normalizeDui } from '@psv/domain';

const REASONS = {
  FORMAT: 'invalid format (expected 9 digits, ########-#)',
  ZERO_NUMBER: 'number 00000000 was never issued',
  CHECK_DIGIT: 'check digit does not match DR-060',
};

const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const arg = process.argv[2];
if (arg === undefined) {
  console.error('Usage: pnpm check:duis <path-outside-the-repo>');
  process.exit(2);
}
const file = resolve(arg);
const fromRoot = relative(repoRoot, file);
if (!fromRoot.startsWith('..') && !isAbsolute(fromRoot)) {
  console.error('Refusing to read a file inside the repository: real DUIs must never be near git.');
  process.exit(2);
}

let lines;
try {
  lines = readFileSync(file, 'utf8').split(/\r?\n/);
} catch {
  console.error('Cannot read the file (check the path).');
  process.exit(2);
}

const entries = lines
  .map((line) => line.trim())
  .filter((line) => line !== '' && !line.startsWith('#'));
if (entries.length === 0) {
  console.error('The file has no DUI lines.');
  process.exit(2);
}

let valid = 0;
entries.forEach((entry, index) => {
  const normalized = normalizeDui(entry);
  const issue = normalized === null ? 'FORMAT' : duiIssue(normalized);
  if (issue === null) valid++;
  console.log(`DUI ${index + 1}: ${issue === null ? 'valid' : `NOT valid (${REASONS[issue]})`}`);
});
console.log(`${valid}/${entries.length} valid`);
process.exit(valid === entries.length ? 0 : 1);
