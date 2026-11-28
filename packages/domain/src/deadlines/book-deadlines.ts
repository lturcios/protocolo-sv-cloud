/**
 * Book deadlines (FR-BOOK-01 CA3, FR-DL-01): last day to authorize instruments (DR-010),
 * digital delivery due date (DR-011) and end of the testimony window (DR-012). Every value
 * comes from a rule parameter (ADR-0008); `certainty` says whether all of them are verified.
 * Edge cases and assumptions: docs/07 §B, OQ-001, OQ-007, OQ-021, OQ-022, OQ-023, OQ-025;
 * testimony window: LR-009 (Decreto 788).
 */
import { addDays, addYears, format, isWeekend, subDays } from 'date-fns';
import { z } from 'zod';
import { todayIn, type Clock } from '../clock.js';
import { getRuleParam, type RuleParamOverride } from '../rules/rule-params.js';

export interface BookDeadlinesInput {
  /** Authorization date of the book (`YYYY-MM-DD`, El Salvador). */
  readonly authorizedAt: string;
  /** Date the last sheet was used, if the book is exhausted (`YYYY-MM-DD`). */
  readonly exhaustedAt?: string | null;
  /**
   * Date the electronic book was delivered to the Sección del Notariado, if it was. Delivery
   * ends the notary's power to issue testimonies (Art. 43, Decreto 788; LR-009).
   */
  readonly deliveredAt?: string | null;
  /** Today's date in El Salvador selects which rule parameters are in force (OQ-021). */
  readonly clock: Clock;
  readonly overrides?: readonly RuleParamOverride[];
  /** Non-working days (`YYYY-MM-DD`) skipped by BUSINESS-day counts. Empty by default. */
  readonly holidays?: readonly string[];
}

export type DeadlineCertainty = 'VERIFIED' | 'UNVERIFIED';

export interface BookDeadlines {
  readonly lastDayToAuthorize: string;
  readonly digitalDeliveryDue: string;
  readonly testimonyWindowEnd: string;
  readonly certainty: DeadlineCertainty;
  /** Sources of the parameters used, to show next to the dates. */
  readonly sourceRefs: readonly string[];
}

const isoDate = z.iso.date();
const DATE_FORMAT = 'yyyy-MM-dd';

/** Local-midnight Date for a `YYYY-MM-DD` string; date-fns then works in calendar days. */
function toDate(value: string, field: string): Date {
  if (!isoDate.safeParse(value).success) throw new RangeError(`${field} must be YYYY-MM-DD`);
  const [year, month, day] = value.split('-').map(Number) as [number, number, number];
  return new Date(year, month - 1, day);
}

const toIso = (date: Date): string => format(date, DATE_FORMAT);

function addBusinessDays(start: Date, days: number, holidays: ReadonlySet<string>): Date {
  let current = start;
  let counted = 0;
  while (counted < days) {
    current = addDays(current, 1);
    if (!isWeekend(current) && !holidays.has(toIso(current))) counted++;
  }
  return current;
}

export function computeBookDeadlines(input: BookDeadlinesInput): BookDeadlines {
  const authorizedAt = toDate(input.authorizedAt, 'authorizedAt');
  const exhaustedAt = input.exhaustedAt == null ? null : toDate(input.exhaustedAt, 'exhaustedAt');
  if (exhaustedAt !== null && exhaustedAt < authorizedAt) {
    throw new RangeError('exhaustedAt must not be before authorizedAt');
  }
  const deliveredAt = input.deliveredAt == null ? null : toDate(input.deliveredAt, 'deliveredAt');
  if (deliveredAt !== null && deliveredAt < (exhaustedAt ?? authorizedAt)) {
    throw new RangeError('deliveredAt must not be before authorizedAt or exhaustedAt');
  }
  const holidays = new Set((input.holidays ?? []).map((h) => toIso(toDate(h, 'holidays'))));

  const asOf = todayIn(input.clock);
  const overrides = input.overrides ?? [];
  const validity = getRuleParam('book.validity', asOf, overrides);
  const delivery = getRuleParam('digitalDelivery', asOf, overrides);
  const testimony = getRuleParam('testimonyWindow', asOf, overrides);

  // addYears clamps 29 February to 28 February in non-leap years (S11, docs/07 §B).
  const anniversary = addYears(authorizedAt, validity.value.years);
  const lastDay =
    validity.value.lastDayRule === 'DAY_BEFORE_ANNIVERSARY' ? subDays(anniversary, 1) : anniversary;

  const deliveryStart = exhaustedAt !== null && exhaustedAt < lastDay ? exhaustedAt : lastDay;
  // A calendar deadline is not moved off a weekend or holiday (OQ-022).
  const deliveryDue =
    delivery.value.dayType === 'BUSINESS'
      ? addBusinessDays(deliveryStart, delivery.value.days, holidays)
      : addDays(deliveryStart, delivery.value.days);

  // Testimonies: during validity or within extraDays after it (business days by default),
  // and never after the electronic book is delivered (Art. 43, Decreto 788; LR-009).
  const testimonyCount =
    testimony.value.dayType === 'BUSINESS'
      ? addBusinessDays(lastDay, testimony.value.extraDays, holidays)
      : addDays(lastDay, testimony.value.extraDays);
  const testimonyEnd =
    deliveredAt !== null && deliveredAt < testimonyCount ? deliveredAt : testimonyCount;

  const used = [validity, delivery, testimony];
  return {
    lastDayToAuthorize: toIso(lastDay),
    digitalDeliveryDue: toIso(deliveryDue),
    testimonyWindowEnd: toIso(testimonyEnd),
    certainty: used.every((p) => p.verified) ? 'VERIFIED' : 'UNVERIFIED',
    sourceRefs: used.map((p) => p.sourceRef),
  };
}
