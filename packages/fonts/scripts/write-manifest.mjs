#!/usr/bin/env node
// Writes files/fonts.manifest.json from the font files (E03-T02, ADR-0005).
// Run after replacing the files with a new Liberation Fonts release:
//   pnpm --filter @psv/fonts manifest <version> <archive-url> <archive-sha256>
// The manifest test then checks every sha256, and FONTS_VERSION in src/index.ts must match.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const [version, archiveUrl, archiveSha256] = process.argv.slice(2);
if (!version || !archiveUrl || !/^[0-9a-f]{64}$/.test(archiveSha256 ?? '')) {
  console.error('Usage: write-manifest.mjs <version> <archive-url> <archive-sha256>');
  process.exit(1);
}

const filesDir = new URL('../files/', import.meta.url);
const families = ['Mono', 'Serif', 'Sans'];
const styles = [
  ['Regular', ''],
  ['Bold', '-bold'],
  ['Italic', '-italic'],
  ['BoldItalic', '-bolditalic'],
];

const fonts = families.flatMap((family) =>
  styles.map(([style, suffix]) => {
    const file = `Liberation${family}-${style}.ttf`;
    const bytes = readFileSync(new URL(file, filesDir));
    return {
      id: `liberation-${family.toLowerCase()}${suffix}`,
      family: `Liberation ${family}`,
      style,
      file,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      version,
    };
  }),
);

const manifest = {
  version,
  source: `https://github.com/liberationfonts/liberation-fonts/releases/tag/${version}`,
  archive: { url: archiveUrl, sha256: archiveSha256 },
  license: { file: 'OFL.txt', name: 'SIL Open Font License 1.1' },
  fonts,
};

writeFileSync(new URL('fonts.manifest.json', filesDir), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`fonts.manifest.json: ${fonts.length} fonts, version ${version}`);
