#!/usr/bin/env node
// Guard for ADR-0008 / NFR-LEGAL-01: legal values must live in versioned parameters
// (packages/domain/src/rules/rule-params.ts, packages/calc/src/tariffs/*.json), never hardcoded.
// Fails when one of the known legal numbers appears as a numeric literal in production code of
// apps/*/src or packages/{layout-engine,pdf-renderer}/src. Comments and strings are ignored
// (the TypeScript parser finds real numeric literals only).
// Exception, same line or the line above:  // not-legal: <reason>
// Usage: node scripts/check-legal-constants.mjs [repoRoot]
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

// ADR-0008 list plus 200 (scan dpi, DR-013), per E00-T08. Compared by value: 0.10 === 0.1.
const LEGAL_VALUES = new Set([25, 15, 0.03, 28571.43, 0.13, 0.1, 200]);

const SCAN_ROOTS = ['packages/layout-engine/src', 'packages/pdf-renderer/src'];
const APPS_DIR = 'apps';
const ALLOWED_FILES = [
  /^packages\/domain\/src\/rules\/rule-params\.ts$/,
  /^packages\/calc\/src\/tariffs\/[^/]+\.json$/,
];
const SKIPPED_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  'coverage',
  'generated',
  'fixtures',
]);
const SOURCE_FILE = /\.(?:[cm]?[jt]s|[jt]sx)$/;
const TEST_FILE = /\.(?:test|spec|e2e-spec)\.(?:[cm]?[jt]s|[jt]sx)$/;
const EXCEPTION = /\/\/\s*not-legal:\s*\S/;

const repoRoot = process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..');
const toPosix = (path) => path.split(sep).join('/');

const isDirectory = (path) => {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
};

const walk = (dir, files = []) => {
  if (!isDirectory(dir)) return files;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRS.has(entry.name)) walk(join(dir, entry.name), files);
    } else if (SOURCE_FILE.test(entry.name)) {
      files.push(join(dir, entry.name));
    }
  }
  return files;
};

const scanRoots = () => {
  const roots = SCAN_ROOTS.map((root) => join(repoRoot, root));
  const appsDir = join(repoRoot, APPS_DIR);
  if (isDirectory(appsDir)) {
    for (const app of readdirSync(appsDir, { withFileTypes: true })) {
      if (app.isDirectory()) roots.push(join(appsDir, app.name, 'src'));
    }
  }
  return roots;
};

const isChecked = (relPath) =>
  !TEST_FILE.test(relPath) && !ALLOWED_FILES.some((pattern) => pattern.test(relPath));

const scriptKind = (file) =>
  file.endsWith('x')
    ? ts.ScriptKind.TSX
    : file.endsWith('.ts')
      ? ts.ScriptKind.TS
      : ts.ScriptKind.JS;

const findViolations = (file, relPath) => {
  const text = readFileSync(file, 'utf8');
  const lines = text.split(/\r?\n/);
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, scriptKind(file));
  const violations = [];
  const visit = (node) => {
    if (ts.isNumericLiteral(node) && LEGAL_VALUES.has(Number(node.text.replace(/_/g, '')))) {
      const { line, character } = source.getLineAndCharacterOfPosition(node.getStart(source));
      const excused = EXCEPTION.test(lines[line] ?? '') || EXCEPTION.test(lines[line - 1] ?? '');
      if (!excused) {
        const literal = node.getText(source); // as written, e.g. "0.10" (node.text would be "0.1")
        violations.push(`${relPath}:${String(line + 1)}:${String(character + 1)}  ${literal}`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return violations;
};

const violations = scanRoots()
  .flatMap((root) => walk(root))
  .map((file) => ({ file, relPath: toPosix(relative(repoRoot, file)) }))
  .filter(({ relPath }) => isChecked(relPath))
  .flatMap(({ file, relPath }) => findViolations(file, relPath));

if (violations.length > 0) {
  console.error(
    `check-legal-constants: ${String(violations.length)} hardcoded legal value(s) (ADR-0008).`,
  );
  for (const violation of violations) console.error(`  ${violation}`);
  console.error(
    'Move the value to packages/domain/src/rules/rule-params.ts or packages/calc/src/tariffs/*.json,',
  );
  console.error('or, if it is not a legal value, justify it with "// not-legal: <reason>".');
  process.exit(1);
}
console.log('check-legal-constants: no hardcoded legal values found.');
