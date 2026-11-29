// Minimal declaration of the fontkit API the engine uses (fontkit 2.0.4 ships no types, and
// @types/fontkit is not an approved dependency, docs/04 §5). The result is checked at runtime
// in registry.ts, so `unknown` is enough here.
declare module 'fontkit' {
  export function create(buffer: Uint8Array, postscriptName?: string): unknown;
}
