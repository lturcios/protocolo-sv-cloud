#!/usr/bin/env node
/**
 * `pnpm psv:physical-test` (E04-T08). Messages are in Spanish: the person running it is the
 * notary's side (Luis during gate G1), not a developer.
 *
 *   psv:physical-test --profile <sheet.json> --printer <printer.json> --out <folder>
 *   psv:physical-test --calibrate FRENTE|VUELTO --p1 dx,dy --p2 dx,dy \
 *       --profile <sheet.json> --printer <printer.json> --out <new-printer.json>
 *
 * Exit codes: 0 done, 1 bad file or failure, 2 bad options.
 */
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { calibratePrinter, generatePhysicalTest, PhysicalTestError } from './physical-test.js';

export interface Streams {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
}

const USAGE = `Uso:
  pnpm psv:physical-test --profile <perfil-de-hoja.json> --printer <impresora.json> --out <carpeta>
      Genera 1-hoja-de-calibracion.pdf, 2-prueba-en-bond.pdf, 3-protocolo.pdf y LEEME.txt.
      Opcional: --instrument <instrumento.json> (por defecto fixtures/physical-test/instrumento-prueba.json).

  pnpm psv:physical-test --calibrate FRENTE|VUELTO --p1 <dx>,<dy> --p2 <dx>,<dy> \\
      --profile <perfil-de-hoja.json> --printer <impresora.json> --out <impresora-nueva.json>
      Calcula una cara del perfil de impresora con lo medido en la hoja de calibración
      (milímetros; positivo = hacia la derecha y hacia abajo).
`;

class UsageError extends Error {}

function deviation(value: string | undefined, flag: string): { dxMm: number; dyMm: number } {
  const parts = (value ?? '').split(',').map((part) => Number(part.trim()));
  const [dxMm, dyMm] = parts;
  if (parts.length !== 2 || !Number.isFinite(dxMm) || !Number.isFinite(dyMm)) {
    throw new UsageError(`${flag} debe ser "dx,dy" en milímetros, por ejemplo ${flag} 0.4,-0.2`);
  }
  return { dxMm: dxMm ?? 0, dyMm: dyMm ?? 0 };
}

export async function main(argv: readonly string[], io: Streams): Promise<number> {
  try {
    const { values } = parseArgs({
      args: [...argv],
      options: {
        profile: { type: 'string' },
        printer: { type: 'string' },
        out: { type: 'string' },
        instrument: { type: 'string' },
        calibrate: { type: 'string' },
        p1: { type: 'string' },
        p2: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
      strict: true,
    });
    if (values.help === true) {
      io.stdout(USAGE);
      return 0;
    }
    const missing = (['profile', 'printer', 'out'] as const).filter((k) => values[k] === undefined);
    if (missing.length > 0) {
      throw new UsageError(`Faltan opciones: ${missing.map((k) => `--${k}`).join(', ')}`);
    }
    const profilePath = resolve(values.profile ?? '');
    const printerPath = resolve(values.printer ?? '');
    const out = resolve(values.out ?? '');

    if (values.calibrate !== undefined) {
      const side = values.calibrate;
      if (side !== 'FRENTE' && side !== 'VUELTO') {
        throw new UsageError('--calibrate debe ser FRENTE o VUELTO');
      }
      const { warnings } = calibratePrinter({
        side,
        p1: deviation(values.p1, '--p1'),
        p2: deviation(values.p2, '--p2'),
        profilePath,
        printerPath,
        outPath: out,
      });
      for (const w of warnings) {
        io.stderr(
          `Aviso: ${w.field} fuera de rango (${String(w.value)}); se usó el límite ${String(w.limitedTo)}. Revise la medición o la impresora.\n`,
        );
      }
      io.stdout(`Perfil de impresora con la cara ${side} calibrada: ${out}\n`);
      return 0;
    }

    const { files } = await generatePhysicalTest({
      profilePath,
      printerPath,
      outDir: out,
      ...(values.instrument === undefined ? {} : { instrumentPath: resolve(values.instrument) }),
    });
    io.stdout(`Listo. Archivos en ${out}:\n${files.map((f) => `  ${f}`).join('\n')}\n`);
    io.stdout('Lea LEEME.txt antes de imprimir.\n');
    return 0;
  } catch (error) {
    if (error instanceof UsageError || (error instanceof TypeError && 'code' in error)) {
      io.stderr(`${error.message}\n\n${USAGE}`);
      return 2;
    }
    if (error instanceof PhysicalTestError) {
      io.stderr(`${error.message}\n`);
      return 1;
    }
    io.stderr(`Error inesperado: ${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
}

/** Run when executed directly (`node dist/cli.js` or the bin), not when imported by tests. */
const invoked = process.argv[1];
if (invoked !== undefined && realpathSync(invoked) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2), {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  });
}
