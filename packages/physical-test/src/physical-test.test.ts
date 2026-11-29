import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { PrinterProfileOffsets } from '@psv/api-contract';
import { PDFDocument } from 'pdf-lib';
import { afterEach, describe, expect, it } from 'vitest';

import { main } from './cli.js';
import { generatePhysicalTest, OUTPUT_FILES } from './physical-test.js';

const fixture = (path: string) =>
  fileURLToPath(new URL(`../../../fixtures/${path}`, import.meta.url));
const PROFILE = fixture('sheet-profiles/protocolo-sv-default.json');
const PRINTER = fixture('printer-profiles/sin-ajuste.json');

const scratch: string[] = [];
const tempDir = () => {
  const dir = mkdtempSync(join(tmpdir(), 'psv-physical-'));
  scratch.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of scratch.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

/** A captured stdout/stderr pair for `main`. */
const io = () => {
  const out: string[] = [];
  const err: string[] = [];
  return {
    out,
    err,
    streams: { stdout: (s: string) => out.push(s), stderr: (s: string) => err.push(s) },
  };
};

describe('physical test files (E04-T08)', () => {
  it('S19: writes 3 clearly named PDFs and a LEEME.txt with Spanish instructions', async () => {
    const out = tempDir();
    const result = await generatePhysicalTest({
      profilePath: PROFILE,
      printerPath: PRINTER,
      outDir: out,
    });
    expect(OUTPUT_FILES).toEqual([
      '1-hoja-de-calibracion.pdf',
      '2-prueba-en-bond.pdf',
      '3-protocolo.pdf',
      'LEEME.txt',
    ]);
    expect(readdirSync(out).sort()).toEqual([...OUTPUT_FILES].sort());
    expect(result.files).toEqual(OUTPUT_FILES.map((name) => join(out, name)));

    const pages = async (name: string) => {
      const pdf = await PDFDocument.load(readFileSync(join(out, name)));
      for (const page of pdf.getPages()) {
        expect(page.getWidth()).toBeCloseTo((216 * 72) / 25.4, 3);
        expect(page.getHeight()).toBeCloseTo((330 * 72) / 25.4, 3);
      }
      return pdf.getPageCount();
    };
    expect(await pages('1-hoja-de-calibracion.pdf')).toBe(2); // FRENTE and VUELTO
    // The test instrument reaches the back of folio 1.
    expect(await pages('2-prueba-en-bond.pdf')).toBe(2);
    expect(await pages('3-protocolo.pdf')).toBe(2);

    const readme = readFileSync(join(out, 'LEEME.txt'), 'utf8');
    for (const text of [
      'Imprima siempre al 100 %',
      '1-hoja-de-calibracion.pdf',
      '2-prueba-en-bond.pdf',
      '3-protocolo.pdf',
      'Papel protocolo El Salvador — lote vigente',
      'Sin ajuste (referencia)',
      'SIN VERIFICAR',
      'Página 1: folio 1 FRENTE',
      'Página 2: folio 1 VUELTO',
      '--calibrate FRENTE',
      'resultados-PLANTILLA.md',
      '0.5 mm',
    ]) {
      expect(readme).toContain(text);
    }
    for (const name of OUTPUT_FILES.slice(0, 3)) {
      expect(readme).toContain(`${sha256(readFileSync(join(out, name)))}  ${name}`);
    }
  });

  it('applies the printer correction to the test and protocol PDFs, not to the calibration sheet', async () => {
    const plain = tempDir();
    await generatePhysicalTest({ profilePath: PROFILE, printerPath: PRINTER, outDir: plain });
    const shiftedPrinter = join(tempDir(), 'printer.json');
    writeFileSync(
      shiftedPrinter,
      JSON.stringify({
        name: 'Corrida',
        offsets: {
          FRENTE: { dxMm: 1, dyMm: -0.5, scaleX: 1, scaleY: 1 },
          VUELTO: { dxMm: 0, dyMm: 0, scaleX: 1, scaleY: 1 },
        },
      }),
    );
    const shifted = tempDir();
    await generatePhysicalTest({
      profilePath: PROFILE,
      printerPath: shiftedPrinter,
      outDir: shifted,
    });
    const same = (name: string) =>
      sha256(readFileSync(join(plain, name))) === sha256(readFileSync(join(shifted, name)));
    expect(same('1-hoja-de-calibracion.pdf')).toBe(true);
    expect(same('2-prueba-en-bond.pdf')).toBe(false);
    expect(same('3-protocolo.pdf')).toBe(false);
  });

  it('rejects an invalid sheet profile naming the field', async () => {
    const bad = join(tempDir(), 'sheet.json');
    const profile = JSON.parse(readFileSync(PROFILE, 'utf8')) as { sides: { FRENTE: object } };
    profile.sides.FRENTE = { ...profile.sides.FRENTE, marginLeftMm: 300 };
    writeFileSync(bad, JSON.stringify(profile));
    await expect(
      generatePhysicalTest({ profilePath: bad, printerPath: PRINTER, outDir: tempDir() }),
    ).rejects.toThrow(/sides\.FRENTE/u);
  });
});

describe('psv:physical-test command (E04-T08)', () => {
  it('S20: runs without a database (no DATABASE_URL, no API packages)', async () => {
    const saved = process.env;
    process.env = Object.fromEntries(
      Object.entries(saved).filter(([key]) => !key.startsWith('DATABASE_URL')),
    );
    try {
      const out = tempDir();
      const { streams, out: stdout } = io();
      const code = await main(['--profile', PROFILE, '--printer', PRINTER, '--out', out], streams);
      expect(code).toBe(0);
      expect(stdout.join('')).toContain('LEEME.txt');
      expect(readdirSync(out)).toHaveLength(4);
    } finally {
      process.env = saved;
    }
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      dependencies: Record<string, string>;
    };
    expect(
      Object.keys(pkg.dependencies).filter((d) => /api$|prisma|pg|redis|bullmq/u.test(d)),
    ).toEqual([]);
  });

  it('explains missing options with exit code 2', async () => {
    const { streams, err } = io();
    expect(await main(['--profile', PROFILE], streams)).toBe(2);
    expect(err.join('')).toContain('--out');
    const help = io();
    expect(await main(['--help'], help.streams)).toBe(0);
    expect(help.out.join('')).toContain('--calibrate');
  });

  it('reports an invalid file with exit code 1', async () => {
    const { streams, err } = io();
    const missing = join(tempDir(), 'no-existe.json');
    expect(
      await main(['--profile', missing, '--printer', PRINTER, '--out', tempDir()], streams),
    ).toBe(1);
    expect(err.join('')).toContain('no-existe.json');
  });

  it('--calibrate solves one side of the printer profile from the measured crosses', async () => {
    const target = join(tempDir(), 'impresora.json');
    const { streams, out } = io();
    const args = ['--calibrate', 'FRENTE', '--p1', '0.4,-0.2', '--p2', '0.4,-0.2'];
    const code = await main(
      [...args, '--profile', PROFILE, '--printer', PRINTER, '--out', target],
      streams,
    );
    expect(code).toBe(0);
    const written = JSON.parse(readFileSync(target, 'utf8')) as { name: string; offsets: unknown };
    const offsets = PrinterProfileOffsets.parse(written.offsets);
    // The same shift at both crosses: move back by it, no scale.
    expect(offsets.FRENTE).toEqual({ dxMm: -0.4, dyMm: 0.2, scaleX: 1, scaleY: 1 });
    expect(offsets.VUELTO).toEqual({ dxMm: 0, dyMm: 0, scaleX: 1, scaleY: 1 });
    expect(written.name).toBe('Sin ajuste (referencia)');
    expect(out.join('')).toContain(target);

    const far = io();
    const farArgs = ['--calibrate', 'VUELTO', '--p1', '20,0', '--p2', '20,0'];
    expect(
      await main(
        [...farArgs, '--profile', PROFILE, '--printer', PRINTER, '--out', target],
        far.streams,
      ),
    ).toBe(0);
    expect(far.err.join('')).toContain('fuera de rango');
    const bad = io();
    expect(
      await main(
        [
          '--calibrate',
          'FRENTE',
          '--p1',
          'x',
          '--p2',
          '0,0',
          '--profile',
          PROFILE,
          '--printer',
          PRINTER,
          '--out',
          target,
        ],
        bad.streams,
      ),
    ).toBe(2);
  });
});
