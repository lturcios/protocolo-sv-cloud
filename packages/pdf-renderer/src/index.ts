// Public API of @psv/pdf-renderer (ADR-0002, skill psv-pdf-print). Runs in Node (worker) and in
// the browser (offline printing): no Node APIs.
export {
  applyOffsets,
  IDENTITY_OFFSETS,
  pageMatrix,
  solveCalibration,
  type CalibrationResult,
  type CalibrationWarning,
  type Deviation,
  type PointMm,
  type PrinterOffsets,
  type PrinterProfile,
} from './calibration.js';
export {
  DOCUMENT_MARGIN_MM,
  planDocument,
  type DocumentBlock,
  type DocumentColumn,
  type DocumentInput,
} from './document.js';
export { LETTER, type PageSize } from './pdf.js';
export {
  CALIBRATION_INSTRUCTIONS,
  calibrationPoints,
  planCalibration,
  planTest,
  TEST_MARK,
  type CalibrationInput,
  type TestInput,
} from './modes.js';
export {
  assertImage,
  createFontKit,
  drawPlan,
  embedPdfFont,
  planProtocol,
  wordOps,
  type DrawOp,
  type FontBytes,
  type FontKit,
  type ImageOp,
  type LineOp,
  type PagePlan,
  type ProtocolInput,
  type ProtocolPlan,
  type ProtocolTypography,
  type TextOp,
} from './protocol.js';
export {
  renderCalibration,
  renderDocument,
  renderPatch,
  renderProtocol,
  renderTest,
  type PatchInput,
} from './render.js';
export { mmToPt, pdfPoint, PT_PER_MM, ptToMm, type PdfPoint } from './units.js';
export { RENDERER_VERSION } from './version.js';
