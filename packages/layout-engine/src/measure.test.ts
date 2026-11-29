import { FONT_IDS, type FontId } from '@psv/fonts';
import { loadFontBytes } from '@psv/fonts/node';
import fc from 'fast-check';
import { describe, expect, inject, it } from 'vitest';
import {
  createFontRegistry,
  createMeasurer,
  fontIdFor,
  openFontkit,
  PT_TO_MM,
  unitsToMm,
  type FontRegistry,
  type OpenFont,
} from './index.js';

function registryWith(ids: readonly FontId[] = FONT_IDS, openFont?: OpenFont): FontRegistry {
  const registry = createFontRegistry(openFont === undefined ? {} : { openFont });
  for (const id of ids) registry.register(id, loadFontBytes(id));
  return registry;
}

const registry = registryWith();
const measurer = createMeasurer(registry);
const mono12 = { fontId: 'liberation-mono', sizePt: 12 } as const;

describe('measure (E03-T03, spec 06 §5)', () => {
  it('S10: Liberation Mono 12 pt, "A" = "i" = 1229/2048 em = 2.540413 mm', () => {
    // The file says unitsPerEm 2048 and 1229 units per glyph, so the em fraction is 1229/2048
    // (0.60009766), not 600/1000: at 12 pt that is 2.540413 mm, 4e-4 mm above 2.54 (ODD L16).
    expect(registry.font('liberation-mono').unitsPerEm).toBe(2048);
    expect(measurer.measureWord('A', mono12).units).toBe(1229);
    const expected = (1229 / 2048) * 12 * (25.4 / 72);
    expect(measurer.measure('A', mono12)).toBeCloseTo(expected, 10);
    expect(measurer.measure('i', mono12)).toBe(measurer.measure('A', mono12));
    expect(Math.abs(measurer.measure('A', mono12) - 2.540413)).toBeLessThan(1e-4);
  });

  it.each(['liberation-mono', 'liberation-serif', 'liberation-sans'] as const)(
    'S11: %s, measure("ab") = measure("a") + measure("b")',
    (fontId) => {
      const style = { fontId, sizePt: 12 };
      const sum = measurer.measure('a', style) + measurer.measure('b', style);
      expect(measurer.measure('ab', style)).toBeCloseTo(sum, 10);
      expect(measurer.measureWord('ab', style).units).toBe(
        measurer.measureWord('a', style).units + measurer.measureWord('b', style).units,
      );
    },
  );

  it.each(['liberation-serif', 'liberation-sans-bold'] as const)(
    '%s: no kerning ("AV", "To") and no ligatures ("fi", "ffl")',
    (fontId) => {
      const style = { fontId, sizePt: 12 };
      const units = (text: string) => measurer.measureWord(text, style).units;
      for (const pair of ['AV', 'To', 'fi', 'ffl']) {
        const separate = [...pair].reduce((total, char) => total + units(char), 0);
        expect(units(pair), pair).toBe(separate);
      }
    },
  );

  it('S11 property: width is additive for any two strings, all fonts (500 runs)', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...FONT_IDS),
        fc.string({ unit: 'grapheme', maxLength: 12 }),
        fc.string({ unit: 'grapheme', maxLength: 12 }),
        (fontId, a, b) => {
          const style = { fontId, sizePt: 11.5 };
          const units = (text: string) => measurer.measureWord(text, style).units;
          expect(units(a + b)).toBe(units(a) + units(b));
          expect(Number.isInteger(units(a))).toBe(true);
        },
      ),
      { numRuns: 500, seed: inject('fcSeed') },
    );
  });

  it('scales linearly with the size and is 0 for an empty string', () => {
    const at10 = measurer.measure('Notario', { fontId: 'liberation-serif', sizePt: 10 });
    const at15 = measurer.measure('Notario', { fontId: 'liberation-serif', sizePt: 15 });
    expect(at15).toBeCloseTo(at10 * 1.5, 10);
    expect(measurer.measure('', mono12)).toBe(0);
  });

  it('bold and italic use their own metrics', () => {
    const regular = measurer.measureWord('Escritura', { fontId: 'liberation-sans', sizePt: 12 });
    const bold = measurer.measureWord('Escritura', { fontId: 'liberation-sans-bold', sizePt: 12 });
    expect(bold.units).toBeGreaterThan(regular.units);
  });

  it('UNKNOWN_GLYPH: a missing glyph is reported and measured as "?"', () => {
    const style = { fontId: 'liberation-serif', sizePt: 12 } as const;
    const han = String.fromCodePoint(0x4e00);
    const result = measurer.measureWord(`a${han}b${han}`, style);
    expect(result.unknownChars).toEqual([han]);
    expect(result.units).toBe(measurer.measureWord('a?b?', style).units);
    expect(measurer.measureWord('año', style).unknownChars).toEqual([]);
  });

  it('a lone surrogate counts as an unknown glyph', () => {
    const lone = String.fromCharCode(0xd800);
    const result = measurer.measureWord(lone, mono12);
    expect(result.unknownChars).toEqual([lone]);
    expect(result.units).toBe(1229);
  });

  it('rejects a size that is not a positive finite number', () => {
    for (const sizePt of [0, -12, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => measurer.measure('a', { fontId: 'liberation-mono', sizePt })).toThrow(
        RangeError,
      );
    }
  });

  it('rejects a font that was not registered', () => {
    const onlyMono = createMeasurer(registryWith(['liberation-mono']));
    expect(() => onlyMono.measure('a', { fontId: 'liberation-serif', sizePt: 12 })).toThrow(
      /not registered: liberation-serif/,
    );
  });
});

describe('measurement cache (E03-T03, spec 06 §9)', () => {
  /** Registry whose fonts count every glyph lookup made through fontkit. */
  function countingRegistry() {
    const calls = { count: 0 };
    const openFont: OpenFont = (bytes) => {
      const font = openFontkit(bytes);
      return {
        unitsPerEm: font.unitsPerEm,
        hasGlyphForCodePoint: (cp) => {
          calls.count++;
          return font.hasGlyphForCodePoint(cp);
        },
        glyphForCodePoint: (cp) => {
          calls.count++;
          return font.glyphForCodePoint(cp);
        },
      };
    };
    return { calls, registry: registryWith(['liberation-mono', 'liberation-serif'], openFont) };
  }

  it('S12: measuring the same word again does not call fontkit', () => {
    const { calls, registry: counted } = countingRegistry();
    const cached = createMeasurer(counted);
    const style = { fontId: 'liberation-serif', sizePt: 12 } as const;
    const first = cached.measure('protocolo', style);
    const afterFirst = calls.count;
    expect(afterFirst).toBeGreaterThan(0);
    expect(cached.measure('protocolo', style)).toBe(first);
    expect(calls.count).toBe(afterFirst);
    // Widths are cached in font units, so another size reuses them too.
    cached.measure('protocolo', { fontId: 'liberation-serif', sizePt: 9 });
    expect(calls.count).toBe(afterFirst);
  });

  it('keys the cache by font: the same word in another font is measured', () => {
    const { calls, registry: counted } = countingRegistry();
    const cached = createMeasurer(counted);
    cached.measure('folio', { fontId: 'liberation-serif', sizePt: 12 });
    const afterSerif = calls.count;
    cached.measure('folio', { fontId: 'liberation-mono', sizePt: 12 });
    expect(calls.count).toBeGreaterThan(afterSerif);
  });

  it('evicts the least recently used word when full', () => {
    const { calls, registry: counted } = countingRegistry();
    const cached = createMeasurer(counted, { cacheSize: 2 });
    const style = { fontId: 'liberation-mono', sizePt: 12 } as const;
    cached.measure('uno', style);
    cached.measure('dos', style);
    cached.measure('uno', style); // "uno" is now the most recent
    cached.measure('tres', style); // evicts "dos"
    const before = calls.count;
    cached.measure('uno', style);
    expect(calls.count).toBe(before);
    cached.measure('dos', style);
    expect(calls.count).toBeGreaterThan(before);
  });

  it('defaults to 20,000 entries (spec 06 §9) and rejects a size below 1', () => {
    expect(createMeasurer(registry).cacheSize).toBe(20_000);
    expect(() => createMeasurer(registry, { cacheSize: 0 })).toThrow(RangeError);
  });
});

describe('font registry', () => {
  it('rejects an unknown font id, empty bytes and a second registration', () => {
    const fresh = createFontRegistry();
    const bytes = loadFontBytes('liberation-mono');
    expect(() => fresh.register('arial' as FontId, bytes)).toThrow(RangeError);
    expect(() => fresh.register('liberation-mono', new Uint8Array(0))).toThrow(RangeError);
    fresh.register('liberation-mono', bytes);
    expect(fresh.has('liberation-mono')).toBe(true);
    expect(fresh.has('liberation-serif')).toBe(false);
    expect(() => fresh.register('liberation-mono', bytes)).toThrow(/already registered/);
  });

  it('rejects bytes that are not a font', () => {
    const fresh = createFontRegistry();
    expect(() => fresh.register('liberation-mono', Uint8Array.from([1, 2, 3, 4]))).toThrow();
  });
});

describe('fontIdFor (style → FontId)', () => {
  it('maps family, bold and italic to the 12 fonts', () => {
    expect(fontIdFor('MONO', false, false)).toBe('liberation-mono');
    expect(fontIdFor('SERIF', true, false)).toBe('liberation-serif-bold');
    expect(fontIdFor('SANS', false, true)).toBe('liberation-sans-italic');
    expect(fontIdFor('SERIF', true, true)).toBe('liberation-serif-bolditalic');
  });
});

describe('unitsToMm', () => {
  it('converts font units with 1 pt = 25.4/72 mm', () => {
    expect(PT_TO_MM).toBe(25.4 / 72);
    expect(unitsToMm(1024, 2048, 12)).toBeCloseTo(6 * PT_TO_MM, 12);
  });
});
