// FR-LET-05: every row of fixtures/num-letras/casos.csv must pass. Rows are agreed with Luis:
// if one looks wrong, do not edit it; record it in the ODD document and ask (E02-T06).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ageToWords,
  dateToWords,
  digitsToWords,
  folioToWords,
  moneyToWords,
  timeToWords,
  toWords,
} from './index.js';

interface Row {
  readonly line: number;
  readonly fn: string;
  readonly input: string;
  readonly options: Readonly<Record<string, string>>;
  readonly expected: string;
}

const text = readFileSync(
  new URL('../../../fixtures/num-letras/casos.csv', import.meta.url),
  'utf8',
);
const lines = text.split(/\r?\n/);
const header = lines[0];
const dataLines = lines.slice(1).filter((line) => line.trim() !== '');

const rows: Row[] = dataLines.map((raw, i) => {
  const fields = raw.split(';');
  if (fields.length !== 4) throw new Error(`line ${String(i + 2)}: expected 4 fields`);
  const [fn = '', input = '', rawOptions = '', expected = ''] = fields;
  const options: Record<string, string> = {};
  for (const pair of rawOptions.split(',').filter((p) => p !== '')) {
    const [key = '', value = ''] = pair.split('=');
    options[key] = value;
  }
  return { line: i + 2, fn, input, options, expected };
});

// Allowed values per option; null = free text (validated by the function itself).
const OPTION_VALUES: Readonly<Record<string, readonly string[] | null>> = {
  case: ['upper', 'lower'],
  gender: ['m', 'f'],
  apocope: ['true', 'false'],
  cents: ['FRACTION', 'WORDS'],
  firstDay: ['uno', 'primero'],
  leapBirthday: ['FEB_28', 'MAR_1'],
  hyphenWord: null,
};

/** Rejects unknown options and unknown values, so nothing in the CSV is silently ignored. */
function pick(row: Row, allowed: readonly string[]): Readonly<Record<string, string>> {
  for (const [key, value] of Object.entries(row.options)) {
    const where = `line ${String(row.line)}`;
    if (!allowed.includes(key)) throw new Error(`${where}: unknown option ${key}`);
    const values = OPTION_VALUES[key];
    if (values !== null && values?.includes(value) !== true) {
      throw new Error(`${where}: unknown value ${key}=${value}`);
    }
  }
  return row.options;
}

const caseOf = (o: Readonly<Record<string, string>>) =>
  o.case === 'upper' ? { case: 'upper' as const } : {};

function run(row: Row): string {
  switch (row.fn) {
    case 'toWords': {
      const o = pick(row, ['case', 'gender', 'apocope']);
      return toWords(Number(row.input), {
        ...caseOf(o),
        ...(o.gender === 'f' ? { gender: 'f' as const } : {}),
        ...(o.apocope === 'true' ? { apocope: true } : {}),
      });
    }
    case 'money': {
      const o = pick(row, ['case', 'cents']);
      const cents = o.cents === 'WORDS' ? ('WORDS' as const) : ('FRACTION' as const);
      return moneyToWords(row.input, { ...caseOf(o), cents });
    }
    case 'date': {
      const o = pick(row, ['case', 'firstDay']);
      const firstDay = o.firstDay === 'primero' ? ('primero' as const) : ('uno' as const);
      return dateToWords(row.input, { ...caseOf(o), firstDay });
    }
    case 'time': {
      const o = pick(row, ['case']);
      const [hh = '', mm = ''] = row.input.split(':');
      return timeToWords(Number(hh), Number(mm), caseOf(o));
    }
    case 'age': {
      const o = pick(row, ['case', 'leapBirthday']);
      const [birth = '', at = ''] = row.input.split('@');
      const leapBirthday = o.leapBirthday === 'MAR_1' ? ('MAR_1' as const) : ('FEB_28' as const);
      return ageToWords(birth, at, { ...caseOf(o), leapBirthday });
    }
    case 'digits': {
      const o = pick(row, ['case', 'hyphenWord']);
      return digitsToWords(row.input, {
        ...caseOf(o),
        ...(o.hyphenWord === undefined ? {} : { hyphenWord: o.hyphenWord }),
      });
    }
    case 'folio':
      pick(row, []);
      return folioToWords(Number(row.input));
    default:
      throw new Error(`line ${String(row.line)}: unknown funcion ${row.fn}`);
  }
}

describe('fixtures/num-letras/casos.csv (FR-LET-05)', () => {
  it('has the documented header and only known functions', () => {
    expect(header).toBe('funcion;entrada;opciones;esperado');
    const known = ['toWords', 'money', 'date', 'time', 'age', 'digits', 'folio'];
    expect(rows.filter((r) => !known.includes(r.fn))).toEqual([]);
  });

  it('S18: every case passes (100 %)', () => {
    const failures = rows
      .map((row) => ({ row, actual: run(row) }))
      .filter(({ row, actual }) => actual !== row.expected)
      .map(
        ({ row, actual }) =>
          `line ${String(row.line)} ${row.fn}(${row.input}): "${actual}" ≠ "${row.expected}"`,
      );
    expect(failures).toEqual([]);
  });

  it('covers every function with at least one case', () => {
    const counts = new Map<string, number>();
    for (const row of rows) counts.set(row.fn, (counts.get(row.fn) ?? 0) + 1);
    expect(Object.fromEntries(counts)).toEqual({
      toWords: 39,
      money: 8,
      date: 5,
      time: 6,
      age: 4,
      digits: 3,
      folio: 5,
    });
  });
});
