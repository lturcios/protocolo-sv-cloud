/**
 * Physical print test (E04-T08, docs/12 §Protocolo de prueba física, gate G1 of docs/14): the
 * calibration sheet, the test on bond paper and the protocol PDF of the test instrument, from a
 * sheet profile and a printer profile on disk. No database, no API: only the engine and the
 * renderer, so the gate can run before the API and the web exist.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Position, PrinterProfileOffsets, SheetGeometry, Typography } from '@psv/api-contract';
import { RULE_PARAMS, type ResolvedDoc } from '@psv/domain';
import { FONT_IDS } from '@psv/fonts';
import { loadFontBytes } from '@psv/fonts/node';
import {
  createFontRegistry,
  createLayoutEngine,
  ENGINE_VERSION,
  type LayoutResult,
  type SheetGeometry as EngineSheet,
  type SideGeometry as EngineSide,
  type Typography as EngineTypography,
} from '@psv/layout-engine';
import {
  calibrationPoints,
  RENDERER_VERSION,
  renderCalibration,
  renderProtocol,
  renderTest,
  solveCalibration,
  type CalibrationWarning,
  type PrinterProfile,
} from '@psv/pdf-renderer';

/** The files written to the output folder, in this order. */
export const OUTPUT_FILES = [
  '1-hoja-de-calibracion.pdf',
  '2-prueba-en-bond.pdf',
  '3-protocolo.pdf',
  'LEEME.txt',
] as const;

export const DEFAULT_INSTRUMENT = fileURLToPath(
  new URL('../../../fixtures/physical-test/instrumento-prueba.json', import.meta.url),
);

type Side = 'FRENTE' | 'VUELTO';

interface Issue {
  readonly path: readonly PropertyKey[];
  readonly message: string;
}
interface Parsed<T> {
  readonly success: boolean;
  readonly data?: T;
  readonly error?: { readonly issues: readonly Issue[] };
}

/** A user-facing error (Spanish): bad file, bad option. */
export class PhysicalTestError extends Error {
  override readonly name = 'PhysicalTestError';
}

function readJson(path: string): Record<string, unknown> {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch {
    throw new PhysicalTestError(`No se pudo leer el archivo ${path}`);
  }
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error();
    return value as Record<string, unknown>;
  } catch {
    throw new PhysicalTestError(`${path} no es un objeto JSON válido`);
  }
}

function valid<T>(result: Parsed<T>, file: string, what: string): T {
  if (result.success && result.data !== undefined) return result.data;
  const issues = (result.error?.issues ?? [])
    .map((issue) => `  - ${issue.path.map(String).join('.') || '(raíz)'}: ${issue.message}`)
    .join('\n');
  throw new PhysicalTestError(`${what} inválido en ${file}:\n${issues}`);
}

export interface SheetProfileFile {
  readonly name: string;
  readonly version?: number;
  readonly verified: boolean;
  readonly sheet: EngineSheet;
}

/** Reads a sheet profile (fixtures/sheet-profiles format) and checks its geometry. */
export function readSheetProfile(path: string): SheetProfileFile {
  const json = readJson(path);
  const sheet = valid(
    SheetGeometry.safeParse({ widthMm: json.widthMm, heightMm: json.heightMm, sides: json.sides }),
    path,
    'Perfil de hoja',
  );
  // Optional fields left undefined by zod are dropped (exactOptionalPropertyTypes).
  const side = (s: SheetGeometry['sides'][Side]): EngineSide => {
    const { baselinesMm, ...rest } = s;
    return baselinesMm === undefined ? rest : { ...rest, baselinesMm };
  };
  return {
    name: typeof json.name === 'string' ? json.name : basename(path),
    ...(typeof json.version === 'number' ? { version: json.version } : {}),
    verified: json.verified === true,
    sheet: {
      widthMm: sheet.widthMm,
      heightMm: sheet.heightMm,
      sides: { FRENTE: side(sheet.sides.FRENTE), VUELTO: side(sheet.sides.VUELTO) },
    },
  };
}

export interface PrinterProfileFile {
  readonly name: string;
  readonly json: Record<string, unknown>;
  readonly offsets: PrinterProfile;
}

/** Reads a printer profile (fixtures/printer-profiles format) and checks its offsets. */
export function readPrinterProfile(path: string): PrinterProfileFile {
  const json = readJson(path);
  const offsets = valid(PrinterProfileOffsets.safeParse(json.offsets), path, 'Perfil de impresora');
  return { name: typeof json.name === 'string' ? json.name : basename(path), json, offsets };
}

interface Instrument {
  readonly doc: ResolvedDoc;
  readonly typography: EngineTypography;
  readonly start: Position;
}

function engineTypography(typography: Typography): EngineTypography {
  const { keepNbsp, ...rest } = typography;
  return keepNbsp === undefined ? rest : { ...rest, keepNbsp };
}

function readInstrument(path: string): Instrument {
  const json = readJson(path);
  const doc = json.doc as { paragraphs?: unknown } | undefined;
  if (typeof doc !== 'object' || !Array.isArray(doc.paragraphs)) {
    throw new PhysicalTestError(`Instrumento inválido en ${path}: falta doc.paragraphs`);
  }
  return {
    doc: doc as ResolvedDoc,
    typography: engineTypography(valid(Typography.safeParse(json.typography), path, 'Tipografía')),
    start: valid(Position.safeParse(json.start), path, 'Posición inicial'),
  };
}

export interface PhysicalTestOptions {
  readonly profilePath: string;
  readonly printerPath: string;
  readonly outDir: string;
  /** Default: fixtures/physical-test/instrumento-prueba.json. */
  readonly instrumentPath?: string;
}

export interface PhysicalTestResult {
  /** Absolute paths, in the order of OUTPUT_FILES. */
  readonly files: readonly string[];
  readonly layout: LayoutResult;
}

const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

/** Writes the three PDFs and LEEME.txt into `outDir` (created when missing). */
export async function generatePhysicalTest(
  options: PhysicalTestOptions,
): Promise<PhysicalTestResult> {
  const profile = readSheetProfile(options.profilePath);
  const printer = readPrinterProfile(options.printerPath);
  const instrumentPath = options.instrumentPath ?? DEFAULT_INSTRUMENT;
  const instrument = readInstrument(instrumentPath);

  const registry = createFontRegistry();
  for (const id of FONT_IDS) registry.register(id, loadFontBytes(id));
  const firstFolio = instrument.start.folio;
  const layout = createLayoutEngine(registry).layout({
    doc: instrument.doc,
    sheet: profile.sheet,
    typography: instrument.typography,
    start: instrument.start,
    // A book of the minimum size starting at the instrument's folio (DR-001).
    book: {
      firstFolio,
      lastFolio: firstFolio + RULE_PARAMS['book.minSheets'].value - 1,
      voidFolios: [],
    },
  });

  const common = {
    layout,
    sheet: profile.sheet,
    fonts: loadFontBytes,
    typography: { family: instrument.typography.family, sizePt: instrument.typography.sizePt },
    printer: printer.offsets,
  };
  // The calibration sheet goes out without correction: it measures the printer as it is.
  const pdfs = [
    await renderCalibration({ sheet: profile.sheet, fonts: loadFontBytes }),
    await renderTest(common),
    await renderProtocol(common),
  ];

  mkdirSync(options.outDir, { recursive: true });
  const files = OUTPUT_FILES.map((name) => join(options.outDir, name));
  pdfs.forEach((bytes, i) => {
    writeFileSync(files[i] ?? '', bytes);
  });
  const readme = readmeText({
    profile,
    printer,
    instrumentPath,
    layout,
    hashes: pdfs.map((bytes, i) => `${sha256(bytes)}  ${OUTPUT_FILES[i] ?? ''}`),
  });
  writeFileSync(files[3] ?? '', readme, 'utf8');
  return { files, layout };
}

interface ReadmeInput {
  readonly profile: SheetProfileFile;
  readonly printer: PrinterProfileFile;
  readonly instrumentPath: string;
  readonly layout: LayoutResult;
  readonly hashes: readonly string[];
}

function readmeText({ profile, printer, instrumentPath, layout, hashes }: ReadmeInput): string {
  const { widthMm, heightMm } = profile.sheet;
  const { p1, p2 } = calibrationPoints(profile.sheet);
  const pages = layout.sidesUsed.map(
    ({ folio, side }, i) => `  Página ${String(i + 1)}: folio ${String(folio)} ${side}`,
  );
  const warnings =
    layout.warnings.length === 0
      ? ['  Ninguno.']
      : layout.warnings.map((warning) => `  - ${JSON.stringify(warning)}`);
  const version = profile.version === undefined ? '' : `, versión ${String(profile.version)}`;
  const lines = [
    'PRUEBA FÍSICA DE IMPRESIÓN — Protocolo SV Cloud',
    '',
    `Perfil de hoja: "${profile.name}"${version} (${String(widthMm)} × ${String(heightMm)} mm) — ${profile.verified ? 'VERIFICADO' : 'SIN VERIFICAR'}`,
    `Perfil de impresora: "${printer.name}"`,
    `Instrumento: ${instrumentPath}`,
    `Motor de maquetación ${ENGINE_VERSION} · Renderer PDF ${RENDERER_VERSION}`,
    ...(profile.verified
      ? []
      : [
          '',
          'AVISO: el perfil de hoja tiene medidas provisionales. Mida primero hojas reales',
          '(fixtures/sheet-profiles/MEDICION-PLANTILLA.md) para que la prueba tenga valor.',
        ]),
    '',
    'ARCHIVOS',
    '  1-hoja-de-calibracion.pdf  Retícula, cruces P1 y P2, renglones del perfil y regla.',
    '                             Va SIN la corrección de la impresora: mide la impresora tal cual.',
    '  2-prueba-en-bond.pdf       El instrumento con la marca "PRUEBA – NO ES PROTOCOLO", con la',
    '                             corrección de la impresora, para revisar sobre papel bond.',
    '  3-protocolo.pdf            El instrumento listo para la hoja de protocolo, con la corrección.',
    '',
    'ANTES DE IMPRIMIR',
    '  - Imprima siempre al 100 % (tamaño real), sin "ajustar a la página" y sin márgenes adicionales.',
    `  - Use papel de ${String(widthMm)} × ${String(heightMm)} mm, el tamaño de la hoja de protocolo.`,
    '',
    'PASO 1. CALIBRAR LA IMPRESORA (papel bond)',
    '  1. Imprima 1-hoja-de-calibracion.pdf: la página 1 es el FRENTE y la página 2 el VUELTO.',
    '  2. Superponga cada página a una hoja de protocolo, contra la luz.',
    `  3. Mida cuántos milímetros se corrió la cruz P1 (arriba a la izquierda, en ${String(p1.xMm)}; ${String(p1.yMm)} mm)`,
    `     y la cruz P2 (abajo a la derecha, en ${String(p2.xMm)}; ${String(p2.yMm)} mm). Positivo = hacia la derecha y hacia abajo.`,
    '  4. Calcule el perfil de la impresora con lo medido (una vez por cara):',
    '       pnpm psv:physical-test --calibrate FRENTE --p1 <dx>,<dy> --p2 <dx>,<dy> \\',
    '         --profile <perfil-de-hoja.json> --printer <impresora-actual.json> --out <impresora-nueva.json>',
    '     Repita con --calibrate VUELTO usando el archivo nuevo como --printer.',
    '  5. Vuelva a generar estos archivos con --printer <impresora-nueva.json>.',
    '',
    'PASO 2. PRUEBA EN BOND',
    '  Imprima 2-prueba-en-bond.pdf y superpóngalo a una hoja de protocolo contra la luz: cada',
    '  renglón de texto debe caer sobre la línea preimpresa.',
    '',
    'PASO 3. PROTOCOLO',
    '  Imprima 3-protocolo.pdf en hojas reales (o fotocopias de la hoja en el mismo gramaje).',
    '  Cada página va en esta cara (dé vuelta la hoja para el VUELTO):',
    ...pages,
    '',
    'PASO 4. MEDIR Y REGISTRAR',
    '  Copie fixtures/physical-test/resultados-PLANTILLA.md como resultados-<fecha>.md y anote la',
    '  desviación de 5 puntos por cara en cada impresora. Criterio (NFR-FID-01): todas las',
    '  desviaciones ≤ 0.5 mm después de calibrar.',
    '',
    'AVISOS DEL MOTOR',
    ...warnings,
    '',
    'HUELLAS SHA-256 (para comprobar que se imprimió este mismo archivo)',
    ...hashes.map((hash) => `  ${hash}`),
    '',
  ];
  return lines.join('\n');
}

export interface CalibrateOptions {
  readonly side: Side;
  /** Measured shift of the crosses P1 and P2, positive to the right and down. */
  readonly p1: { readonly dxMm: number; readonly dyMm: number };
  readonly p2: { readonly dxMm: number; readonly dyMm: number };
  readonly profilePath: string;
  readonly printerPath: string;
  readonly outPath: string;
}

/**
 * Solves one side of the printer profile from the calibration sheet (FR-PRN-03) and writes the
 * profile with that side replaced; the other side and the rest of the file are kept.
 */
export function calibratePrinter(options: CalibrateOptions): {
  readonly warnings: readonly CalibrationWarning[];
} {
  const profile = readSheetProfile(options.profilePath);
  const printer = readPrinterProfile(options.printerPath);
  const { p1, p2 } = calibrationPoints(profile.sheet);
  const result = solveCalibration(p1, p2, options.p1, options.p2);
  const offsets = { ...printer.offsets, [options.side]: result.stepped };
  writeFileSync(options.outPath, `${JSON.stringify({ ...printer.json, offsets }, null, 2)}\n`);
  return { warnings: result.warnings };
}
