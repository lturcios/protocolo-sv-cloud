/**
 * Canonical JSON: the same data always gives the same text, so its SHA-256 is a stable
 * fingerprint (FR-LAY-02 `inputHash`/`outputHash`, ADR-0006 frozen lines).
 *
 * - Object keys sorted by UTF-16 code units (`Array.prototype.sort`, locale independent);
 *   properties whose value is `undefined` are omitted.
 * - Arrays keep their order.
 * - No whitespace. Strings are written as `JSON.stringify` writes them.
 * - Numbers rounded to 4 decimals with `round4` (spec 06 §5), written without trailing zeros;
 *   `-0` is written `0`. Integers are kept exact.
 * - Only JSON data is accepted: plain objects (or without prototype), arrays, strings, finite
 *   numbers, booleans and null. Anything else throws, because silently dropping or converting it
 *   would change the hash without anyone noticing. Errors name the type, never the value
 *   (documents carry personal data, docs/11).
 */
import { Sha256 } from './sha256.js';

/** Output rounding for every coordinate: `Math.round(x * 1e4) / 1e4` (spec 06 §5), `-0` → 0. */
export function round4(value: number): number {
  if (Number.isInteger(value)) return value === 0 ? 0 : value;
  const rounded = Math.round(value * 1e4) / 1e4;
  return rounded === 0 ? 0 : rounded;
}

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) throw new RangeError('canonicalJson: numbers must be finite');
  return String(round4(value));
}

function isPlainObject(value: object): boolean {
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** Receives the canonical JSON piece by piece, in order. */
type Sink = (piece: string) => void;

/**
 * One serializer for both outputs: `canonicalJson` collects the pieces into a string and
 * `canonicalSha256Hex` feeds them to an incremental SHA-256, so the two can never disagree.
 */
function write(value: unknown, emit: Sink, ancestors: object[]): void {
  if (value === null) {
    emit('null');
    return;
  }
  switch (typeof value) {
    case 'boolean':
      emit(value ? 'true' : 'false');
      return;
    case 'string':
      emit(JSON.stringify(value));
      return;
    case 'number':
      emit(formatNumber(value));
      return;
    case 'object':
      writeContainer(value, emit, ancestors);
      return;
    default:
      throw new TypeError(`canonicalJson: unsupported value of type ${typeof value}`);
  }
}

// Field names repeat thousands of times in a layout (xMm, widthMm, …): quote each once, with
// its colon. The cache is bounded so arbitrary keys in other data cannot make it grow forever.
const QUOTED_KEYS = new Map<string, string>();
const QUOTED_KEYS_LIMIT = 4096;

function quotedKey(key: string): string {
  let quoted = QUOTED_KEYS.get(key);
  if (quoted === undefined) {
    quoted = `${JSON.stringify(key)}:`;
    if (QUOTED_KEYS.size < QUOTED_KEYS_LIMIT) QUOTED_KEYS.set(key, quoted);
  }
  return quoted;
}

/**
 * Ancestors are a stack, searched only past CYCLE_CHECK_DEPTH levels: a cycle always grows the
 * depth without limit, so it is still found, and ordinary data (a few levels deep) pays only a
 * push and a pop per container instead of Set insertions (E03-T12).
 */
const CYCLE_CHECK_DEPTH = 64;

function writeContainer(value: object, emit: Sink, ancestors: object[]): void {
  if (ancestors.length > CYCLE_CHECK_DEPTH && ancestors.includes(value)) {
    throw new TypeError('canonicalJson: circular structure');
  }
  ancestors.push(value);
  if (Array.isArray(value)) {
    emit('[');
    for (let i = 0; i < value.length; i++) {
      if (i > 0) emit(',');
      write(value[i] as unknown, emit, ancestors);
    }
    emit(']');
  } else if (isPlainObject(value)) {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    emit('{');
    let first = true;
    for (const key of keys) {
      const item = record[key];
      if (item === undefined) continue;
      if (!first) emit(',');
      first = false;
      emit(quotedKey(key));
      write(item, emit, ancestors);
    }
    emit('}');
  } else {
    throw new TypeError('canonicalJson: only plain objects and arrays are supported');
  }
  ancestors.pop();
}

/** Canonical JSON text of JSON data (see the module comment for the rules). */
export function canonicalJson(value: unknown): string {
  let text = '';
  write(
    value,
    (piece) => {
      text += piece;
    },
    [],
  );
  return text;
}

/**
 * `sha256Hex(canonicalJson(value))`, computed while serializing: the canonical text is never
 * built as one string (a layout fingerprints megabytes of it, E03-T12).
 */
export function canonicalSha256Hex(value: unknown): string {
  const hash = new Sha256();
  write(value, (piece) => hash.update(piece), []);
  return hash.digestHex();
}
