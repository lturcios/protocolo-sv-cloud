/**
 * Injected time source (docs/17: never call `new Date()` directly in logic). Deadlines and
 * displayed dates use America/El_Salvador (UTC-6, no DST; RG-03); storage stays in UTC.
 */
export interface Clock {
  now(): Date;
}

export const EL_SALVADOR_TZ = 'America/El_Salvador';

/** Clock frozen at one instant, for tests: `new FixedClock('2026-03-15T16:00:00Z')`. */
export class FixedClock implements Clock {
  readonly #epochMs: number;

  constructor(iso: string) {
    const epochMs = Date.parse(iso);
    if (Number.isNaN(epochMs)) throw new RangeError(`Invalid instant: ${iso}`);
    this.#epochMs = epochMs;
  }

  now(): Date {
    return new Date(this.#epochMs);
  }
}

/** Calendar date (`YYYY-MM-DD`) of `clock.now()` in the given IANA time zone. */
export function todayIn(clock: Clock, timeZone: string = EL_SALVADOR_TZ): string {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(clock.now());
}
