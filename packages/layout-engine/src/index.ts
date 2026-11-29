// Public API of @psv/layout-engine (docs/06-LAYOUT-ENGINE-SPEC.md). Pure TypeScript: no DOM, no
// Node, no I/O (ADR-0001).
export { canonicalJson, round4 } from './canonical.js';
export {
  createFontRegistry,
  fontIdFor,
  openFontkit,
  type FontkitFont,
  type FontRegistry,
  type LoadedFont,
  type OpenFont,
} from './fonts/registry.js';
export {
  createMeasurer,
  PT_TO_MM,
  unitsToMm,
  type Measurer,
  type TextStyle,
  type WordMeasure,
} from './measure.js';
export { sha256, sha256Hex, utf8Bytes } from './sha256.js';
export { ENGINE_VERSION } from './version.js';
