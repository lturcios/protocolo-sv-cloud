import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FONT_IDS, FONTS, FONTS_VERSION, fontUrl, type FontId } from './index.js';
import { loadFontBytes } from './node.js';

interface ManifestEntry {
  id: string;
  family: string;
  style: string;
  file: string;
  sha256: string;
  version: string;
}
interface Manifest {
  version: string;
  source: string;
  archive: { url: string; sha256: string };
  license: { file: string; name: string };
  fonts: ManifestEntry[];
}

const filesDir = new URL('../files/', import.meta.url);
const readFile = (name: string) => readFileSync(new URL(name, filesDir));
const manifest = JSON.parse(readFile('fonts.manifest.json').toString('utf8')) as Manifest;
const ttfFiles = readdirSync(filesDir)
  .filter((name) => name.endsWith('.ttf'))
  .sort();
const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

describe('font files (E03-T02, ADR-0005)', () => {
  it('S6: 12 TrueType files, Liberation Mono/Serif/Sans in 4 styles', () => {
    expect(ttfFiles).toHaveLength(12);
    for (const family of ['Mono', 'Serif', 'Sans']) {
      for (const style of ['Regular', 'Bold', 'Italic', 'BoldItalic']) {
        expect(ttfFiles).toContain(`Liberation${family}-${style}.ttf`);
      }
    }
    for (const name of ttfFiles) {
      expect([...readFile(name).subarray(0, 4)], name).toEqual([0x00, 0x01, 0x00, 0x00]);
    }
  });

  it('S6: ships the SIL Open Font License with the copyright notices', () => {
    const license = readFile('OFL.txt').toString('utf8');
    expect(license).toContain('SIL OPEN FONT LICENSE Version 1.1');
    expect(license).toContain('Copyright (c) 2012 Red Hat, Inc.');
    expect(license).toContain('Reserved Font Name Liberation');
    expect(manifest.license).toEqual({ file: 'OFL.txt', name: 'SIL Open Font License 1.1' });
  });
});

describe('fonts.manifest.json (E03-T02)', () => {
  it('S7: every sha256 matches its file', () => {
    expect(manifest.fonts).toHaveLength(12);
    for (const entry of manifest.fonts) {
      expect(sha256(readFile(entry.file)), entry.file).toBe(entry.sha256);
    }
  });

  it('S7: lists every font file exactly once, in FONT_IDS order', () => {
    expect(manifest.fonts.map((entry) => entry.id)).toEqual([...FONT_IDS]);
    expect(manifest.fonts.map((entry) => entry.file).sort()).toEqual(ttfFiles);
  });

  it('S9: records the release version and its source', () => {
    expect(manifest.version).toBe('2.1.5');
    expect(FONTS_VERSION).toBe(manifest.version);
    expect(manifest.fonts.every((entry) => entry.version === manifest.version)).toBe(true);
    expect(manifest.source).toBe(
      'https://github.com/liberationfonts/liberation-fonts/releases/tag/2.1.5',
    );
    expect(manifest.archive.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('agrees with the FONTS catalog (family, style, file)', () => {
    for (const entry of manifest.fonts) {
      const font = FONTS[entry.id as FontId];
      expect({ family: font.family, style: font.style, file: font.file }).toEqual({
        family: entry.family,
        style: entry.style,
        file: entry.file,
      });
    }
  });
});

describe('FONTS catalog', () => {
  it('uses the FontId names of spec 06 §2', () => {
    expect(FONT_IDS).toEqual([
      'liberation-mono',
      'liberation-mono-bold',
      'liberation-mono-italic',
      'liberation-mono-bolditalic',
      'liberation-serif',
      'liberation-serif-bold',
      'liberation-serif-italic',
      'liberation-serif-bolditalic',
      'liberation-sans',
      'liberation-sans-bold',
      'liberation-sans-italic',
      'liberation-sans-bolditalic',
    ]);
  });

  it('maps each font to its typography family, weight and slant', () => {
    expect(FONTS['liberation-mono']).toMatchObject({
      typography: 'MONO',
      bold: false,
      italic: false,
    });
    expect(FONTS['liberation-serif-bolditalic']).toMatchObject({
      typography: 'SERIF',
      bold: true,
      italic: true,
    });
    expect(FONTS['liberation-sans-italic']).toMatchObject({
      typography: 'SANS',
      bold: false,
      italic: true,
    });
  });
});

describe('loadFontBytes (Node)', () => {
  it("S8: loadFontBytes('liberation-mono') returns a non-empty Uint8Array", () => {
    const bytes = loadFontBytes('liberation-mono');
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(0);
    // A plain Uint8Array, not a Node Buffer: the engine must not depend on Node types.
    expect(Object.getPrototypeOf(bytes)).toBe(Uint8Array.prototype);
    expect(sha256(bytes)).toBe(manifest.fonts[0]?.sha256);
  });

  it('returns a fresh copy on every call', () => {
    const first = loadFontBytes('liberation-sans');
    first[0] = 0xff;
    expect(loadFontBytes('liberation-sans')[0]).toBe(0x00);
  });

  it('rejects an unknown font id with RangeError', () => {
    expect(() => loadFontBytes('courier-new' as FontId)).toThrow(RangeError);
  });
});

describe('fontUrl (web)', () => {
  it('points to the file inside the package', () => {
    const url = fontUrl('liberation-serif-bold');
    expect(url.href.endsWith('/files/LiberationSerif-Bold.ttf')).toBe(true);
    expect(readFileSync(fileURLToPath(url)).length).toBeGreaterThan(0);
  });

  it('rejects an unknown font id with RangeError', () => {
    expect(() => fontUrl('arial' as FontId)).toThrow(RangeError);
  });
});
