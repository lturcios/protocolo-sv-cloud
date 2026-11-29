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

function serialize(value: unknown, ancestors: Set<object>): string {
  if (value === null) return 'null';
  switch (typeof value) {
    case 'boolean':
      return value ? 'true' : 'false';
    case 'string':
      return JSON.stringify(value);
    case 'number':
      return formatNumber(value);
    case 'object':
      return serializeContainer(value, ancestors);
    default:
      throw new TypeError(`canonicalJson: unsupported value of type ${typeof value}`);
  }
}

function serializeContainer(value: object, ancestors: Set<object>): string {
  if (ancestors.has(value)) throw new TypeError('canonicalJson: circular structure');
  ancestors.add(value);
  let text: string;
  if (Array.isArray(value)) {
    text = `[${value.map((item: unknown) => serialize(item, ancestors)).join(',')}]`;
  } else if (isPlainObject(value)) {
    const record = value as Record<string, unknown>;
    const members = Object.keys(record)
      .sort()
      .filter((key) => record[key] !== undefined)
      .map((key) => `${JSON.stringify(key)}:${serialize(record[key], ancestors)}`);
    text = `{${members.join(',')}}`;
  } else {
    throw new TypeError('canonicalJson: only plain objects and arrays are supported');
  }
  ancestors.delete(value);
  return text;
}

/** Canonical JSON text of JSON data (see the module comment for the rules). */
export function canonicalJson(value: unknown): string {
  return serialize(value, new Set());
}
