/** Layout inputs shared by API, web and engine: Position, Typography (spec 06 §5), SheetGeometry (§4). */
import { Side } from '@psv/domain';
import { z } from 'zod';
import { steppedNumber } from './numbers.js';

export const SideSchema = z.enum([Side.FRENTE, Side.VUELTO]);

/** Same shape as `Position` in @psv/domain (folio, side, 1-based line). */
export const Position = z.strictObject({
  folio: z.int().min(1),
  side: SideSchema,
  line: z.int().min(1),
});
export type Position = z.infer<typeof Position>;

/** Spec 06 §5; omitted fields take the spec defaults. */
export const Typography = z.strictObject({
  family: z.enum(['MONO', 'SERIF', 'SANS']),
  sizePt: steppedNumber(8, 16, 0.5),
  align: z.enum(['JUSTIFY', 'LEFT']).default('JUSTIFY'),
  blankFill: z.enum(['DASHES', 'LINE', 'NONE']).default('DASHES'),
  fillerMinMm: z.number().min(0).default(3),
  dashChar: z.literal('-').default('-'),
  minWordGapRatio: z.number().gt(0).max(1).default(1),
  maxWordGapRatio: z.number().min(1).default(3),
  hyphenation: z.enum(['NONE', 'FORCED_ONLY']).default('FORCED_ONLY'),
  paragraphMode: z.enum(['CONTINUOUS', 'NEW_LINE']).default('CONTINUOUS'),
  keepNbsp: z.boolean().optional(),
});
export type Typography = z.infer<typeof Typography>;
export type TypographyInput = z.input<typeof Typography>;

export const SideGeometry = z.strictObject({
  lineCount: z.int().min(1),
  firstBaselineMm: z.number().min(0),
  linePitchMm: z.number().gt(0),
  marginLeftMm: z.number().min(0),
  marginRightMm: z.number().min(0),
  /** Variable pitch: replaces firstBaseline + pitch; one entry per line. */
  baselinesMm: z.array(z.number().min(0)).optional(),
});
export type SideGeometry = z.infer<typeof SideGeometry>;

const lastBaselineMm = (side: SideGeometry): number =>
  side.baselinesMm?.[side.lineCount - 1] ??
  side.firstBaselineMm + (side.lineCount - 1) * side.linePitchMm;

/** Spec 06 §4, plus: positive usable width, baselinesMm length = lineCount, lines inside the sheet. */
export const SheetGeometry = z
  .strictObject({
    widthMm: z.number().gt(0),
    heightMm: z.number().gt(0),
    sides: z.strictObject({ FRENTE: SideGeometry, VUELTO: SideGeometry }),
  })
  .superRefine((sheet, ctx) => {
    for (const side of SideSchema.options) {
      const geometry = sheet.sides[side];
      const path = ['sides', side];
      if (
        geometry.baselinesMm !== undefined &&
        geometry.baselinesMm.length !== geometry.lineCount
      ) {
        ctx.addIssue({
          code: 'custom',
          path: [...path, 'baselinesMm'],
          message: 'Must have lineCount entries',
        });
      }
      if (sheet.widthMm - geometry.marginLeftMm - geometry.marginRightMm <= 0) {
        ctx.addIssue({ code: 'custom', path, message: 'Margins leave no usable width' });
      }
      if (lastBaselineMm(geometry) > sheet.heightMm) {
        ctx.addIssue({ code: 'custom', path, message: 'Last line falls outside the sheet' });
      }
    }
  });
export type SheetGeometry = z.infer<typeof SheetGeometry>;
