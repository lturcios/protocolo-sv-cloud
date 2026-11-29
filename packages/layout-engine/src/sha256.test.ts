import fc from 'fast-check';
import { describe, expect, inject, it } from 'vitest';
import { Sha256, sha256Hex, utf8Bytes } from './index.js';

// Expected digests: NIST FIPS 180-4 examples, plus boundary cases computed once with Node's
// crypto (the engine itself may not use it, ADR-0001).
const repeatA = (n: number) => 'a'.repeat(n);

describe('sha256Hex (E03-T01)', () => {
  it('S1: "abc" (NIST)', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it.each([
    ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
    [
      'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq',
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    ],
    [
      'abcdefghbcdefghicdefghijdefghijkefghijklfghijklmghijklmnhijklmnoijklmnopjklmnopqklmnopqrlmnopqrsmnopqrstnopqrstu',
      'cf5b16a778af8380036ce59e7b0492370b249b11e8f07a51afac45037afee9d1',
    ],
  ])('NIST vector %j', (message, digest) => {
    expect(sha256Hex(message)).toBe(digest);
  });

  it('NIST vector: one million "a" (1 MB)', () => {
    expect(sha256Hex(repeatA(1_000_000))).toBe(
      'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0',
    );
  });

  // Padding edges: 55 bytes still fit one block with the length, 56 need a second block.
  it.each([
    [55, '9f4390f8d30c2dd92ec9f095b65e2b9ae9b0a925a5258e241c9f1e910f734318'],
    [56, 'b35439a4ac6f0948b6d6f9e3c6af0f5f590ce20f1bde7090ef7970686ec6738a'],
    [63, '7d3e74a05d7db15bce4ad9ec0658ea98e3f06eeecf16b4c6fff2da457ddc2f34'],
    [64, 'ffe054fe7ae0cb6dc65c3af9b61d5209f439851db43d0ba5997337df154668eb'],
    [65, '635361c48bb9eab14198e76ea8ab7f1a41685d6ad62aa9146d301d4f17eb0ae0'],
    [119, '31eba51c313a5c08226adf18d4a359cfdfd8d2e816b13f4af952f7ea6584dcfb'],
    [120, '2f3d335432c70b580af0e8e1b3674a7c020d683aa5f73aaaedfdc55af904c21c'],
  ])('padding edge: %i bytes', (length, digest) => {
    expect(sha256Hex(repeatA(length))).toBe(digest);
  });

  it('hashes every byte value from bytes', () => {
    const bytes = Uint8Array.from({ length: 256 }, (_, i) => i);
    expect(sha256Hex(bytes)).toBe(
      '40aff2e9d2d8922e47afd4648e6967497158785fbd1da870e7110266bf944880',
    );
  });

  it.each([
    ['ñ', '024bb90888ca89a15a19e9bdd8c712bfb070465fce1ef25e43c170ea44fc5e5f'],
    ['€', 'c4cc90ed3d26f12d4b08a75140970a7904035c31cbb4515a83f19b9003c00d1d'],
    ['😀', 'f0443a342c5ef54783a111b51ba56c938e474c32324d90c3a60c9c8e3a37e2d9'],
    [
      'Año dos mil veintiséis — “Ñ”',
      '516f34afe17e18c446ac3dd89ceea25189ff86aeb5de61a63066405d3e70f245',
    ],
  ])('encodes strings as UTF-8: %j', (text, digest) => {
    expect(sha256Hex(text)).toBe(digest);
  });

  it('encodes a lone surrogate as U+FFFD, like TextEncoder', () => {
    const loneHighSurrogate = String.fromCharCode(0xd800);
    expect(sha256Hex(loneHighSurrogate)).toBe(
      '83d544ccc223c057d2bf80d3f2a32982c32c3c0db8e2674820da5064783fb097',
    );
    expect([...utf8Bytes(loneHighSurrogate)]).toEqual([0xef, 0xbf, 0xbd]);
    expect([...utf8Bytes(String.fromCharCode(0xdc00, 0x61))]).toEqual([0xef, 0xbf, 0xbd, 0x61]);
  });

  it('is pure: the input bytes are not modified', () => {
    const bytes = Uint8Array.from([1, 2, 3]);
    sha256Hex(bytes);
    expect([...bytes]).toEqual([1, 2, 3]);
  });

  it('properties: a string and its UTF-8 bytes hash the same; 64 lowercase hex chars (500 runs)', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'binary', maxLength: 200 }), (text) => {
        const digest = sha256Hex(text);
        expect(digest).toMatch(/^[0-9a-f]{64}$/);
        expect(sha256Hex(utf8Bytes(text))).toBe(digest);
      }),
      { numRuns: 500, seed: inject('fcSeed') },
    );
  });
});

describe('utf8Bytes (E03-T01)', () => {
  it('encodes 1-, 2-, 3- and 4-byte characters', () => {
    expect([...utf8Bytes('aé€😀')]).toEqual([
      0x61, 0xc3, 0xa9, 0xe2, 0x82, 0xac, 0xf0, 0x9f, 0x98, 0x80,
    ]);
  });
});

describe('Sha256 incremental (E03-T12)', () => {
  it('property: any split of the text gives the digest of the whole text (500 runs)', () => {
    fc.assert(
      fc.property(
        fc.string({ unit: 'binary', maxLength: 200 }),
        fc.array(fc.nat(), { maxLength: 6 }),
        (text, cuts) => {
          const points = [...new Set(cuts.map((cut) => cut % (text.length + 1)))].sort(
            (a, b) => a - b,
          );
          const hash = new Sha256();
          let from = 0;
          for (const point of points) {
            hash.update(text.slice(from, point));
            from = point;
          }
          hash.update(text.slice(from));
          expect(hash.digestHex()).toBe(sha256Hex(text));
        },
      ),
      { numRuns: 500, seed: inject('fcSeed') },
    );
  });

  it('joins a surrogate pair split across updates; a lone high surrogate at the end is U+FFFD', () => {
    const smile = '😀';
    const split = new Sha256().update(smile.charAt(0)).update(smile.charAt(1)).digestHex();
    expect(split).toBe(sha256Hex(smile));
    const lone = new Sha256().update(`a${smile.charAt(0)}`).digestHex();
    expect(lone).toBe(sha256Hex(Uint8Array.from([0x61, 0xef, 0xbf, 0xbd])));
  });

  it('rejects an update after digest', () => {
    const hash = new Sha256().update('abc');
    expect(hash.digestHex()).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(() => hash.update('d')).toThrow(/after digest/);
  });
});
