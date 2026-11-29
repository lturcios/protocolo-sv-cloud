// Node side of the pdf-hash test (E04-T05). Runs with plain `node` (not through Playwright's
// loader, which breaks the CommonJS interop of fontkit's dependencies) and prints one JSON
// object: the payload for the browser and the sha256 of each mode rendered in Node.
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';

import { FONT_IDS } from '@psv/fonts';
import { loadFontBytes } from '@psv/fonts/node';
import { createFontRegistry, createLayoutEngine } from '@psv/layout-engine';
import { renderCalibration, renderProtocol, renderTest } from '@psv/pdf-renderer';

const SHEET = {
  widthMm: 216,
  heightMm: 330,
  sides: {
    FRENTE: { lineCount: 24, firstBaselineMm: 40, linePitchMm: 10.5, marginLeftMm: 30, marginRightMm: 15 },
    VUELTO: { lineCount: 24, firstBaselineMm: 40, linePitchMm: 10.5, marginLeftMm: 15, marginRightMm: 30 },
  },
};

// A valid 1 × 1 PNG for the test-sheet background.
const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

// Fonts the three modes use: the instrument (Serif), the mark and the calibration labels (Sans).
const USED_FONTS = ['liberation-serif', 'liberation-serif-bold', 'liberation-sans', 'liberation-sans-bold'];

const registry = createFontRegistry();
for (const id of FONT_IDS) registry.register(id, loadFontBytes(id));
const layout = createLayoutEngine(registry).layout({
  doc: {
    paragraphs: [
      { align: 'CENTER', runs: [{ kind: 'text', text: 'COMPRAVENTA', bold: true }] },
      {
        runs: [
          {
            kind: 'text',
            text: 'En la ciudad de San Miguel, a las diez horas del día quince de marzo de dos mil veintiséis, ante mí, ',
          },
          { kind: 'text', text: 'JUAN PÉREZ', bold: true },
          {
            kind: 'text',
            text: ', notario de este domicilio, comparecen los señores que adelante se nombran.',
          },
        ],
      },
    ],
  },
  sheet: SHEET,
  typography: {
    family: 'SERIF',
    sizePt: 12,
    align: 'JUSTIFY',
    blankFill: 'DASHES',
    fillerMinMm: 3,
    dashChar: '-',
    minWordGapRatio: 1,
    maxWordGapRatio: 3,
    hyphenation: 'FORCED_ONLY',
    paragraphMode: 'CONTINUOUS',
  },
  start: { folio: 1, side: 'VUELTO', line: 20 },
  book: { firstFolio: 1, lastFolio: 25, voidFolios: [] },
});

const base = { layout, sheet: SHEET, fonts: loadFontBytes, typography: { family: 'SERIF', sizePt: 12 } };
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

const hashes = {
  protocol: sha256(await renderProtocol(base)),
  test: sha256(
    await renderTest({ ...base, background: { FRENTE: new Uint8Array(Buffer.from(PNG_BASE64, 'base64')) } }),
  ),
  calibration: sha256(await renderCalibration({ sheet: SHEET, fonts: loadFontBytes })),
};

const payload = {
  layout,
  sheet: SHEET,
  fonts: Object.fromEntries(USED_FONTS.map((id) => [id, Buffer.from(loadFontBytes(id)).toString('base64')])),
  background: PNG_BASE64,
};

process.stdout.write(JSON.stringify({ payload, hashes }));
