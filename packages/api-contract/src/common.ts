/** Shared base schemas: ids, dates, cursor pagination and the error body (psv-backend-nestjs). */
import { z } from 'zod';

/** Primary keys are UUIDs generated with `crypto.randomUUID()` (docs/05). */
export const Id = z.uuid();
export type Id = z.infer<typeof Id>;

/** Calendar date `YYYY-MM-DD` (deadlines, El Salvador dates). */
export const IsoDate = z.iso.date();
export type IsoDate = z.infer<typeof IsoDate>;

/** UTC timestamp, e.g. `2026-11-28T16:00:00Z` (storage is UTC, RG-03). */
export const IsoDateTime = z.iso.datetime();
export type IsoDateTime = z.infer<typeof IsoDateTime>;

export const PAGE_LIMIT_DEFAULT = 20;
export const PAGE_LIMIT_MAX = 100;

/** `?cursor=&limit=`: opaque cursor, limit 1–100 (query strings are coerced). */
export const PaginationQuery = z.strictObject({
  cursor: z.string().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(PAGE_LIMIT_MAX).default(PAGE_LIMIT_DEFAULT),
});
export type PaginationQuery = z.infer<typeof PaginationQuery>;
export type PaginationQueryInput = z.input<typeof PaginationQuery>;

/** A page of `item`: `{ items, nextCursor }`; `nextCursor` is null on the last page. */
export function paginated<T extends z.ZodType>(item: T) {
  return z.strictObject({ items: z.array(item), nextCursor: z.string().min(1).nullable() });
}

/** Error body `{ error: { code, message, details? } }`; never a stack trace (psv-backend-nestjs). */
export const ErrorResponse = z.strictObject({
  error: z.strictObject({
    code: z.string().regex(/^PSV-[A-Z]+-\d{3}$/),
    message: z.string().min(1),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
});
export type ErrorResponse = z.infer<typeof ErrorResponse>;
