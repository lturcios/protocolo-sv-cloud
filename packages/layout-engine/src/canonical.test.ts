import fc from 'fast-check';
import { describe, expect, inject, it } from 'vitest';
import { canonicalJson, canonicalSha256Hex, ENGINE_VERSION, round4, sha256Hex } from './index.js';

describe('ENGINE_VERSION (spec 06)', () => {
  it('starts at 1.0.0', () => {
    expect(ENGINE_VERSION).toBe('1.0.0');
  });
});

describe('canonicalJson (E03-T01)', () => {
  it('S2: sorts keys and keeps array order, no spaces', () => {
    expect(canonicalJson({ b: 1, a: [2, 1] })).toBe('{"a":[2,1],"b":1}');
  });

  it('S3: rounds numbers to 4 decimals', () => {
    expect(canonicalJson({ x: 1.23456 })).toBe('{"x":1.2346}');
  });

  it('sorts nested keys at every level', () => {
    expect(canonicalJson({ z: { d: 1, c: [{ y: 2, x: 1 }] }, a: null })).toBe(
      '{"a":null,"z":{"c":[{"x":1,"y":2}],"d":1}}',
    );
  });

  it('writes numbers without trailing zeros, and -0 as 0', () => {
    expect(canonicalJson([1.5, 2.1, 3, 0.00004, -0, -0.00004, -1.23456, 100])).toBe(
      '[1.5,2.1,3,0,0,0,-1.2346,100]',
    );
  });

  it('keeps integers exact, even large ones', () => {
    expect(canonicalJson([Number.MAX_SAFE_INTEGER, -123456789012])).toBe(
      '[9007199254740991,-123456789012]',
    );
  });

  it('writes booleans, null and strings like JSON', () => {
    const quote = String.fromCharCode(34);
    const text = `línea ${quote}uno${quote}`;
    expect(canonicalJson({ t: true, f: false, n: null, s: text })).toBe(
      `{"f":false,"n":null,"s":${JSON.stringify(text)},"t":true}`,
    );
  });

  it('omits object properties whose value is undefined', () => {
    expect(canonicalJson({ a: 1, b: undefined })).toBe('{"a":1}');
  });

  it('sorts keys by UTF-16 code units, independent of locale', () => {
    expect(canonicalJson({ b: 1, B: 2, á: 3, a: 4 })).toBe('{"B":2,"a":4,"b":1,"á":3}');
  });

  it.each([
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['-Infinity', Number.NEGATIVE_INFINITY],
  ])('rejects %s with RangeError', (_, value) => {
    expect(() => canonicalJson({ x: value })).toThrow(RangeError);
  });

  it.each([
    ['undefined in an array', [undefined]],
    ['a function', { f: () => 1 }],
    ['a bigint', { n: 1n }],
    ['a symbol', { s: Symbol('s') }],
    ['a Date', { d: new Date(0) }],
    ['a Map', { m: new Map() }],
    ['a typed array', { b: new Uint8Array(1) }],
  ])('rejects %s with TypeError', (_, value) => {
    expect(() => canonicalJson(value)).toThrow(TypeError);
  });

  it('rejects circular structures', () => {
    const node: Record<string, unknown> = { a: 1 };
    node.self = node;
    expect(() => canonicalJson(node)).toThrow(TypeError);
  });

  it('accepts the same object twice when it is not circular', () => {
    const shared = { v: 1 };
    expect(canonicalJson({ a: shared, b: [shared] })).toBe('{"a":{"v":1},"b":[{"v":1}]}');
  });

  it('accepts objects without prototype', () => {
    const bare = Object.create(null) as Record<string, number>;
    bare.k = 1;
    expect(canonicalJson(bare)).toBe('{"k":1}');
  });

  it('never echoes values in error messages (personal data, docs/11)', () => {
    const secret = 'DUI 12345678-9';
    try {
      canonicalJson({ name: secret, when: new Date(0) });
      throw new Error('expected TypeError');
    } catch (error) {
      expect(error).toBeInstanceOf(TypeError);
      expect((error as Error).message).not.toContain(secret);
    }
  });

  const json = fc.letrec((tie) => ({
    value: fc.oneof(
      { depthSize: 'small' },
      fc.constant(null),
      fc.boolean(),
      fc.string(),
      fc.double({ noNaN: true, noDefaultInfinity: true, min: -1e9, max: 1e9 }),
      fc.array(tie('value')),
      fc.dictionary(fc.string(), tie('value')),
    ),
  })).value;

  it('properties: key order does not matter; output is valid JSON; idempotent (500 runs)', () => {
    fc.assert(
      fc.property(json, (value) => {
        const text = canonicalJson(value);
        const parsed: unknown = JSON.parse(text);
        expect(canonicalJson(parsed)).toBe(text);
        expect(canonicalJson(reverseKeys(value))).toBe(text);
      }),
      { numRuns: 500, seed: inject('fcSeed') },
    );
  });
});

describe('canonicalSha256Hex (E03-T12)', () => {
  it('equals sha256Hex(canonicalJson(value)) for any JSON value (500 runs)', () => {
    const value = fc.letrec((tie) => ({
      v: fc.oneof(
        { depthSize: 'small' },
        fc.constant(null),
        fc.boolean(),
        fc.string({ unit: 'binary' }),
        fc.double({ noNaN: true, noDefaultInfinity: true, min: -1e9, max: 1e9 }),
        fc.array(tie('v')),
        fc.dictionary(fc.string(), tie('v')),
      ),
    })).v;
    fc.assert(
      fc.property(value, (v) => {
        expect(canonicalSha256Hex(v)).toBe(sha256Hex(canonicalJson(v)));
      }),
      { numRuns: 500, seed: inject('fcSeed') },
    );
  });

  it('rejects what canonicalJson rejects', () => {
    expect(() => canonicalSha256Hex({ d: new Date(0) })).toThrow(TypeError);
    expect(() => canonicalSha256Hex([Number.NaN])).toThrow(RangeError);
  });
});

describe('round4 (spec 06 §5)', () => {
  it.each([
    [1.23456, 1.2346],
    [1.23454, 1.2345],
    [2.54, 2.54],
    [-0, 0],
    [-0.00004, 0],
    [7, 7],
  ])('round4(%d) = %d', (input, expected) => {
    expect(Object.is(round4(input), expected)).toBe(true);
  });

  it('property: idempotent (500 runs)', () => {
    fc.assert(
      fc.property(fc.double({ noNaN: true, noDefaultInfinity: true, min: -1e6, max: 1e6 }), (x) => {
        expect(round4(round4(x))).toBe(round4(x));
      }),
      { numRuns: 500, seed: inject('fcSeed') },
    );
  });
});

/** Same data, with object keys inserted in reverse order. */
function reverseKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reverseKeys);
  if (value !== null && typeof value === 'object') {
    // fromEntries defines own properties, so a "__proto__" key stays a plain key.
    const entries = Object.entries(value).reverse();
    return Object.fromEntries(entries.map(([key, item]) => [key, reverseKeys(item)]));
  }
  return value;
}
