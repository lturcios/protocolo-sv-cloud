/**
 * SHA-256 (FIPS 180-4), synchronous and pure. The engine must give the same hashes in Node and in
 * the browser worker without I/O (ADR-0001), so it uses neither Node `crypto` nor
 * `crypto.subtle` (asynchronous) nor `TextEncoder` (a host global): strings are encoded to UTF-8
 * here.
 */

// First 32 bits of the fractional parts of the cube roots of the first 64 primes.
const K: readonly number[] = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

// First 32 bits of the fractional parts of the square roots of the first 8 primes.
const INITIAL_HASH: readonly number[] = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
];

const BLOCK_BYTES = 64;
const HEX = '0123456789abcdef';

const rotr = (x: number, n: number): number => (x >>> n) | (x << (32 - n));

/**
 * UTF-8 bytes of a string. A lone surrogate becomes U+FFFD, exactly as `TextEncoder` does, so
 * the hash of a string never depends on the host.
 */
export function utf8Bytes(text: string): Uint8Array {
  const out = new Uint8Array(text.length * 3);
  let n = 0;
  for (let i = 0; i < text.length; i++) {
    let code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        i++;
      }
    }
    if (code >= 0xd800 && code <= 0xdfff) code = 0xfffd;
    if (code < 0x80) {
      out[n++] = code;
    } else if (code < 0x800) {
      out[n++] = 0xc0 | (code >> 6);
      out[n++] = 0x80 | (code & 0x3f);
    } else if (code < 0x10000) {
      out[n++] = 0xe0 | (code >> 12);
      out[n++] = 0x80 | ((code >> 6) & 0x3f);
      out[n++] = 0x80 | (code & 0x3f);
    } else {
      out[n++] = 0xf0 | (code >> 18);
      out[n++] = 0x80 | ((code >> 12) & 0x3f);
      out[n++] = 0x80 | ((code >> 6) & 0x3f);
      out[n++] = 0x80 | (code & 0x3f);
    }
  }
  return out.subarray(0, n);
}

// Typed copies for the hot loop, and one reusable message schedule (sha256 never re-enters).
const K32 = Int32Array.from(K);
const SCHEDULE = new Int32Array(64);

/**
 * Compresses the 64-byte block of `bytes` at `offset` into `h` (FIPS 180-4 §6.2.2). Works on
 * signed 32-bit integers (`| 0` keeps every sum modulo 2^32) with plain locals: no allocation
 * per block, which matters for the megabytes hashed by every layout (E03-T12).
 */
function compress(h: Int32Array, bytes: Uint8Array, offset: number): void {
  const w = SCHEDULE;
  for (let t = 0; t < 16; t++) {
    const i = offset + t * 4;
    w[t] =
      ((bytes[i] as number) << 24) |
      ((bytes[i + 1] as number) << 16) |
      ((bytes[i + 2] as number) << 8) |
      (bytes[i + 3] as number);
  }
  for (let t = 16; t < 64; t++) {
    const w15 = w[t - 15] as number; // not-legal: SHA-256 message schedule (FIPS 180-4)
    const w2 = w[t - 2] as number;
    const s0 = rotr(w15, 7) ^ rotr(w15, 18) ^ (w15 >>> 3);
    const s1 = rotr(w2, 17) ^ rotr(w2, 19) ^ (w2 >>> 10);
    w[t] = ((w[t - 16] as number) + s0 + (w[t - 7] as number) + s1) | 0;
  }

  let a = h[0] as number;
  let b = h[1] as number;
  let c = h[2] as number;
  let d = h[3] as number;
  let e = h[4] as number;
  let f = h[5] as number;
  let g = h[6] as number;
  let hh = h[7] as number;
  for (let t = 0; t < 64; t++) {
    // not-legal: SHA-256 rotation amounts (FIPS 180-4)
    const sigma1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
    const choose = (e & f) ^ (~e & g);
    const temp1 = (hh + sigma1 + choose + (K32[t] as number) + (w[t] as number)) | 0;
    const sigma0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
    const majority = (a & b) ^ (a & c) ^ (b & c);
    const temp2 = (sigma0 + majority) | 0;
    hh = g;
    g = f;
    f = e;
    e = (d + temp1) | 0;
    d = c;
    c = b;
    b = a;
    a = (temp1 + temp2) | 0;
  }
  h[0] = ((h[0] as number) + a) | 0;
  h[1] = ((h[1] as number) + b) | 0;
  h[2] = ((h[2] as number) + c) | 0;
  h[3] = ((h[3] as number) + d) | 0;
  h[4] = ((h[4] as number) + e) | 0;
  h[5] = ((h[5] as number) + f) | 0;
  h[6] = ((h[6] as number) + g) | 0;
  h[7] = ((h[7] as number) + hh) | 0;
}

/** SHA-256 digest (32 bytes). The input is not modified. */
export function sha256(data: Uint8Array): Uint8Array {
  const h = Int32Array.from(INITIAL_HASH);
  // Whole blocks straight from the input; only the tail is copied to add the padding.
  const fullBlocks = Math.floor(data.length / BLOCK_BYTES);
  for (let block = 0; block < fullBlocks; block++) compress(h, data, block * BLOCK_BYTES);

  // Padding: 0x80, zeros, then the bit length as 64-bit big endian (one or two blocks).
  const rest = data.length - fullBlocks * BLOCK_BYTES;
  const tail = new Uint8Array(rest + 9 <= BLOCK_BYTES ? BLOCK_BYTES : 2 * BLOCK_BYTES);
  tail.set(data.subarray(fullBlocks * BLOCK_BYTES));
  tail[rest] = 0x80;
  const view = new DataView(tail.buffer);
  const bitLength = data.length * 8;
  view.setUint32(tail.length - 8, Math.floor(bitLength / 0x100000000));
  view.setUint32(tail.length - 4, bitLength >>> 0);
  for (let offset = 0; offset < tail.length; offset += BLOCK_BYTES) compress(h, tail, offset);

  const digest = new Uint8Array(32);
  const out = new DataView(digest.buffer);
  for (let i = 0; i < 8; i++) out.setInt32(i * 4, h[i] as number);
  return digest;
}

/** SHA-256 as 64 lowercase hex characters; strings are hashed as UTF-8. */
export function sha256Hex(input: string | Uint8Array): string {
  return toHex(typeof input === 'string' ? sha256OfText(input) : sha256(input));
}

/**
 * Incremental SHA-256 of UTF-8 text: `update` encodes each piece straight into a 64-byte block
 * and compresses it as it fills, so long canonical JSON can be hashed while it is written,
 * without building the whole string or byte array (E03-T12). Lone surrogates → U+FFFD; a
 * surrogate pair split across two `update` calls is joined.
 */
export class Sha256 {
  readonly #h = Int32Array.from(INITIAL_HASH);
  readonly #block = new Uint8Array(BLOCK_BYTES);
  #fill = 0;
  #total = 0;
  /** High surrogate left at the end of the previous update, or -1. */
  #pendingHigh = -1;
  #done = false;

  #push(byte: number): void {
    this.#block[this.#fill++] = byte;
    if (this.#fill === BLOCK_BYTES) {
      compress(this.#h, this.#block, 0);
      this.#fill = 0;
    }
  }

  #pushCodePoint(code: number): void {
    if (code < 0x800) {
      this.#push(0xc0 | (code >> 6));
      this.#push(0x80 | (code & 0x3f));
      this.#total += 2;
    } else if (code < 0x10000) {
      this.#push(0xe0 | (code >> 12));
      this.#push(0x80 | ((code >> 6) & 0x3f));
      this.#push(0x80 | (code & 0x3f));
      this.#total += 3;
    } else {
      this.#push(0xf0 | (code >> 18));
      this.#push(0x80 | ((code >> 12) & 0x3f));
      this.#push(0x80 | ((code >> 6) & 0x3f));
      this.#push(0x80 | (code & 0x3f));
      this.#total += 4;
    }
  }

  update(text: string): this {
    if (this.#done) throw new Error('Sha256: update after digest');
    const block = this.#block;
    for (let i = 0; i < text.length; i++) {
      let code = text.charCodeAt(i);
      if (this.#pendingHigh >= 0) {
        const high = this.#pendingHigh;
        this.#pendingHigh = -1;
        if (code >= 0xdc00 && code <= 0xdfff) {
          this.#pushCodePoint(0x10000 + ((high - 0xd800) << 10) + (code - 0xdc00));
          continue;
        }
        this.#pushCodePoint(0xfffd); // the lone high surrogate
      }
      if (code < 0x80) {
        // ASCII, almost all of canonical JSON: written inline (no call per byte).
        block[this.#fill++] = code;
        this.#total += 1;
        if (this.#fill === BLOCK_BYTES) {
          compress(this.#h, block, 0);
          this.#fill = 0;
        }
        continue;
      }
      if (code >= 0xd800 && code <= 0xdbff) {
        this.#pendingHigh = code;
        continue;
      }
      if (code >= 0xdc00 && code <= 0xdfff) code = 0xfffd;
      this.#pushCodePoint(code);
    }
    return this;
  }

  /** Finishes the hash (no more updates) and returns the 32-byte digest. */
  digest(): Uint8Array {
    if (this.#pendingHigh >= 0) {
      this.#pendingHigh = -1;
      this.#pushCodePoint(0xfffd);
    }
    this.#done = true;
    // Padding: 0x80, zeros up to 56 bytes in the last block, then the bit length (big endian).
    const bitLength = this.#total * 8;
    this.#push(0x80);
    while (this.#fill !== BLOCK_BYTES - 8) this.#push(0);
    for (const word of [Math.floor(bitLength / 0x100000000), bitLength >>> 0]) {
      this.#push((word >>> 24) & 0xff);
      this.#push((word >>> 16) & 0xff);
      this.#push((word >>> 8) & 0xff);
      this.#push(word & 0xff);
    }
    const digest = new Uint8Array(32);
    const out = new DataView(digest.buffer);
    for (let i = 0; i < 8; i++) out.setInt32(i * 4, this.#h[i] as number);
    return digest;
  }

  digestHex(): string {
    return toHex(this.digest());
  }
}

function toHex(digest: Uint8Array): string {
  let hex = '';
  for (const byte of digest) hex += (HEX[byte >> 4] ?? '') + (HEX[byte % 16] ?? '');
  return hex;
}

/** SHA-256 of the UTF-8 bytes of `text`, the same as `sha256(utf8Bytes(text))`. */
function sha256OfText(text: string): Uint8Array {
  return new Sha256().update(text).digest();
}
