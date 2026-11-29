/**
 * Width cache (spec 06 §9): a two-generation approximation of least-recently-used.
 *
 * New and recently used entries live in `recent`; when it holds half the capacity it becomes
 * `old` and a fresh `recent` starts, which drops whatever was in the previous `old`, the least
 * recently used entries (an approximation of LRU, holding at most 2 × ⌈capacity / 2⌉ entries,
 * one more than the capacity when it is odd). A hit in `recent` touches nothing, so the hot path is a single Map
 * lookup instead of a delete and re-insert per hit (E03-T12). The cache only avoids measuring
 * again: it never changes a width, so the policy cannot change any layout output.
 */
export class Lru<K, V> {
  readonly #half: number;
  #recent = new Map<K, V>();
  #old = new Map<K, V>();

  constructor(readonly capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new RangeError('Cache size must be an integer ≥ 1');
    }
    this.#half = Math.ceil(capacity / 2);
  }

  get(key: K): V | undefined {
    const recent = this.#recent.get(key);
    if (recent !== undefined) return recent;
    const old = this.#old.get(key);
    if (old !== undefined) {
      this.#old.delete(key);
      this.#insert(key, old);
    }
    return old;
  }

  set(key: K, value: V): void {
    if (this.#recent.has(key)) {
      this.#recent.set(key, value);
      return;
    }
    this.#old.delete(key);
    this.#insert(key, value);
  }

  #insert(key: K, value: V): void {
    if (this.#recent.size >= this.#half) {
      this.#old = this.#recent;
      this.#recent = new Map();
    }
    this.#recent.set(key, value);
  }
}
