// Golden PDF (E04-T06, docs/12): each case is rendered, rasterized with `pdftoppm -r 150` and
// compared with test/golden/png/<case>.png using pixelmatch (threshold 0.1, 0 different pixels).
// Without pdftoppm the comparison is skipped with a message locally; in CI (CI=true) a missing
// pdftoppm fails, so the golden can never pass there without comparing (S16).
// `golden:update` (CONFIRM_GOLDEN=1) rewrites the PNGs, with Docker when pdftoppm is missing.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';

import { GOLDEN_CASES } from './cases.js';
import { hasDocker, hasPdftoppm, popplerVersion, rasterize } from './raster.js';

const UPDATE = process.env.PSV_GOLDEN_UPDATE === '1';
// PSV_GOLDEN_DOCKER=1 compares with the Docker poppler too (machines without pdftoppm).
const DOCKER = process.env.PSV_GOLDEN_DOCKER === '1';
const LOCAL = hasPdftoppm();
const useDocker = !LOCAL && (UPDATE || DOCKER);
const CAN_COMPARE = LOCAL || DOCKER;
const IN_CI = process.env.CI === 'true' || process.env.CI === '1';
const pngPath = (name: string) => new URL(`./png/${name}.png`, import.meta.url);

describe('golden PDF (E04-T06)', () => {
  it('has the five cases of the epic', () => {
    expect(Object.keys(GOLDEN_CASES)).toEqual([
      'protocolo',
      'prueba',
      'calibracion',
      'parche-vacio',
      'documento',
    ]);
  });

  it.runIf(IN_CI)('CI can compare: pdftoppm is installed (S16)', () => {
    expect(
      LOCAL,
      'pdftoppm is missing in CI: install poppler-utils (.github/workflows/ci.yml)',
    ).toBe(true);
  });

  if (UPDATE) {
    it('writes the reference PNGs (golden:update)', async () => {
      if (useDocker && !hasDocker()) throw new Error('golden:update needs pdftoppm or Docker');
      for (const [name, render] of Object.entries(GOLDEN_CASES)) {
        writeFileSync(pngPath(name), rasterize(await render(), useDocker));
      }
      writeFileSync(
        new URL('./png/POPPLER.txt', import.meta.url),
        `${popplerVersion(useDocker)}\n`,
      );
    }, 600_000);
    return;
  }

  for (const [name, render] of Object.entries(GOLDEN_CASES)) {
    const title = CAN_COMPARE
      ? `${name}: 0 different pixels against png/${name}.png`
      : `${name}: OMITIDO, pdftoppm no está instalado (la CI lo compara con poppler-utils; local con Docker: PSV_GOLDEN_DOCKER=1)`;
    it.skipIf(!CAN_COMPARE)(title, async () => {
      const path = pngPath(name);
      expect(existsSync(path), `missing golden png/${name}.png (run golden:update)`).toBe(true);
      const expected = PNG.sync.read(readFileSync(path));
      const actual = PNG.sync.read(rasterize(await render(), useDocker));
      expect([actual.width, actual.height]).toEqual([expected.width, expected.height]);
      const different = pixelmatch(
        actual.data,
        expected.data,
        undefined,
        expected.width,
        expected.height,
        { threshold: 0.1 },
      );
      expect(different).toBe(0);
    });
  }
});
