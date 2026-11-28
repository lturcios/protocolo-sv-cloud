// Test-only reader of fixtures/num-letras/casos.csv (FR-LET-05). Excluded from the build.
import { readFileSync } from 'node:fs';

export interface Case {
  readonly input: string;
  readonly options: Readonly<Record<string, string>>;
  readonly rawOptions: string;
  readonly expected: string;
}

const CSV_URL = new URL('../../../../fixtures/num-letras/casos.csv', import.meta.url);

/** Rows of casos.csv for one `funcion` (`funcion;entrada;opciones;esperado`). */
export function readCases(fn: string): Case[] {
  return readFileSync(CSV_URL, 'utf8')
    .split(/\r?\n/)
    .slice(1)
    .filter((line) => line.startsWith(`${fn};`))
    .map((line) => {
      const [, input = '', rawOptions = '', expected = ''] = line.split(';');
      const options: Record<string, string> = {};
      for (const pair of rawOptions.split(',').filter((p) => p !== '')) {
        const [key = '', value = ''] = pair.split('=');
        options[key] = value;
      }
      return { input, options, rawOptions, expected };
    });
}
