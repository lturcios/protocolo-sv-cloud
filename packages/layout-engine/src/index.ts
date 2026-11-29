// Public API of @psv/layout-engine (docs/06-LAYOUT-ENGINE-SPEC.md). Pure TypeScript: no DOM, no
// Node, no I/O (ADR-0001).
export {
  breakParagraph,
  type BreakOptions,
  type BrokenLine,
  type BrokenParagraph,
  type Hyphenation,
  type LineEnd,
  type LinePiece,
  type PieceSegment,
  type WordTooLongWarning,
} from './break-lines.js';
export { canonicalJson, canonicalSha256Hex, round4 } from './canonical.js';
export {
  createLineFlow,
  placeLines,
  type BookOutOfSheetsWarning,
  type FlowBook,
  type FlowOptions,
  type FlowResult,
  type LineFlow,
  type LineSlot,
  type SheetGeometry,
  type SideGeometry,
} from './flow.js';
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
  positionLine,
  type BlankFill,
  type Filler,
  type LaidOutSegment,
  type LaidOutWord,
  type LineAlign,
  type PositionedLine,
  type PositionOptions,
} from './justify.js';
export {
  createLayoutEngine,
  type LaidOutLine,
  type LayoutEngine,
  type LayoutInput,
  type LayoutResult,
  type LayoutWarning,
  type Typography,
} from './layout.js';
export {
  createMeasurer,
  PT_TO_MM,
  unitsToMm,
  type Measurer,
  type TextStyle,
  type WordMeasure,
} from './measure.js';
export { Sha256, sha256, sha256Hex, utf8Bytes } from './sha256.js';
export {
  spaceStyleAfter,
  tokenizeDoc,
  type LineBreak,
  type SegmentStyle,
  type TokenizedDoc,
  type TokenParagraph,
  type Word,
  type WordSegment,
} from './tokenize.js';
export { ENGINE_VERSION } from './version.js';
