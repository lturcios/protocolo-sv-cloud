/** Printer calibration (FR-PRN-01): offset ±10 mm (step 0.1) and scale 0.950–1.050 (step 0.001). */
import { z } from 'zod';
import { steppedNumber } from './numbers.js';

/** Adjustment for ONE side; front and back may differ (docs/05 printer_profiles.offsets). */
export const PrinterOffsets = z.strictObject({
  dxMm: steppedNumber(-10, 10, 0.1),
  dyMm: steppedNumber(-10, 10, 0.1),
  scaleX: steppedNumber(0.95, 1.05, 0.001),
  scaleY: steppedNumber(0.95, 1.05, 0.001),
});
export type PrinterOffsets = z.infer<typeof PrinterOffsets>;

export const PrinterProfileOffsets = z.strictObject({
  FRENTE: PrinterOffsets,
  VUELTO: PrinterOffsets,
});
export type PrinterProfileOffsets = z.infer<typeof PrinterProfileOffsets>;
