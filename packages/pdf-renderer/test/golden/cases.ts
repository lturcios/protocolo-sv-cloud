// The five golden PDF cases of E04-T06 (one page each), on the default sheet profile.
import { readFileSync } from 'node:fs';

import { FONT_IDS } from '@psv/fonts';
import { loadFontBytes } from '@psv/fonts/node';
import { createFontRegistry, createLayoutEngine, type SheetGeometry } from '@psv/layout-engine';
import { PNG } from 'pngjs';

import {
  renderCalibration,
  renderDocument,
  renderPatch,
  renderProtocol,
  renderTest,
} from '../../src/index.js';

interface SheetProfile {
  readonly widthMm: number;
  readonly heightMm: number;
  readonly sides: SheetGeometry['sides'];
}

const profile = JSON.parse(
  readFileSync(
    new URL('../../../../fixtures/sheet-profiles/protocolo-sv-default.json', import.meta.url),
    'utf8',
  ),
) as SheetProfile;
const SHEET: SheetGeometry = {
  widthMm: profile.widthMm,
  heightMm: profile.heightMm,
  sides: profile.sides,
};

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
            text: 'En la ciudad de San Miguel, a las diez horas del día quince de marzo de dos mil veintiséis. Ante mí, ',
          },
          { kind: 'text', text: 'JUAN PÉREZ', bold: true },
          {
            kind: 'text',
            text: ', notario de este domicilio, comparecen los señores que adelante se nombran, quienes me piden que haga constar en esta escritura pública el contrato de ',
          },
          { kind: 'text', text: 'compraventa', underline: true },
          { kind: 'text', text: ' siguiente.' },
        ],
      },
      { runs: [{ kind: 'text', text: 'Doy fe.' }] },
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
  start: { folio: 1, side: 'FRENTE', line: 1 },
  book: { firstFolio: 1, lastFolio: 25, voidFolios: [] },
});

/** A light-gray grid as the sheet background of the test case (deterministic PNG). */
function backgroundPng(): Uint8Array {
  const png = new PNG({ width: 216, height: 330 });
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      const i = (png.width * y + x) * 4;
      const value = x % 20 === 0 || y % 20 === 0 ? 170 : 255;
      png.data[i] = value;
      png.data[i + 1] = value;
      png.data[i + 2] = value;
      png.data[i + 3] = 255;
    }
  }
  return new Uint8Array(PNG.sync.write(png));
}

const base = {
  layout,
  sheet: SHEET,
  fonts: loadFontBytes,
  typography: { family: 'SERIF', sizePt: 12 },
} as const;

export const GOLDEN_CASES: Readonly<Record<string, () => Promise<Uint8Array>>> = {
  protocolo: () => renderProtocol(base),
  prueba: () => renderTest({ ...base, background: { FRENTE: backgroundPng() } }),
  calibracion: () => renderCalibration({ sheet: SHEET, fonts: loadFontBytes, sides: ['FRENTE'] }),
  'parche-vacio': () => renderPatch({ sheet: SHEET, items: [] }),
  documento: () =>
    renderDocument({
      fonts: loadFontBytes,
      header: ['Lic. Ana López, Notario', 'Avenida Roosevelt 10, San Miguel'],
      blocks: [
        { kind: 'heading', text: 'PRESUPUESTO' },
        {
          kind: 'paragraph',
          text: 'Cliente: Juan Pérez. Operación: compraventa de inmueble urbano por cincuenta mil dólares, otorgada en la ciudad de San Miguel.',
        },
        {
          kind: 'table',
          columns: [
            { title: 'Concepto', weight: 3 },
            { title: 'Fuente', weight: 2 },
            { title: 'Monto', weight: 1, align: 'RIGHT' },
          ],
          rows: [
            ['Derechos de registro', 'Tarifa CNR (pendiente de verificación)', '150.00'],
            ['Impuesto de transferencia', 'LR-021', '642.86'],
            ['Honorarios', 'Convenio', '500.00'],
          ],
        },
        { kind: 'paragraph', text: 'Total: 1,292.86. Válido por 15 días.', bold: true },
        { kind: 'paragraph', text: 'Montos de referencia; las tarifas oficiales pueden variar.' },
      ],
    }),
};
