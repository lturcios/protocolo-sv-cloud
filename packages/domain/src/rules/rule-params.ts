/**
 * Legal rule parameters (ADR-0008, NFR-LEGAL-01). The values here are the defaults; the
 * system can override them by date range (`system_rule_params`, E05-T10). Every parameter
 * cites its DR-/LR- source and says whether it is verified; the UI shows "pendiente de
 * verificación" when `verified` is false.
 */
import { z } from 'zod';
import { DomainError } from '../errors.js';

const VALUE_SCHEMAS = {
  'book.minSheets': z.int().positive(),
  'book.validity': z.strictObject({
    years: z.int().positive(),
    lastDayRule: z.enum(['DAY_BEFORE_ANNIVERSARY', 'ANNIVERSARY']),
  }),
  digitalDelivery: z.strictObject({
    days: z.int().positive(),
    dayType: z.enum(['CALENDAR', 'BUSINESS']),
  }),
  testimonyWindow: z.strictObject({
    extraDays: z.int().nonnegative(),
    dayType: z.enum(['CALENDAR', 'BUSINESS']),
  }),
  'signature.reservedLines': z.int().nonnegative(),
  'digitalDelivery.scanDpi': z.int().positive(),
} as const;

export type RuleParamKey = keyof typeof VALUE_SCHEMAS;
export type RuleParamValue<K extends RuleParamKey> = z.infer<(typeof VALUE_SCHEMAS)[K]>;

export interface RuleParamDefinition<K extends RuleParamKey> {
  readonly key: K;
  readonly value: Readonly<RuleParamValue<K>>;
  readonly unit: string;
  readonly sourceRef: string;
  readonly verified: boolean;
  readonly notes: string;
}

/** A system override, as stored in `system_rule_params`. Validated before use. */
export interface RuleParamOverride {
  readonly key: string;
  readonly value: unknown;
  /** First day the override applies (`YYYY-MM-DD`). */
  readonly effectiveFrom: string;
  /** Last day the override applies (`YYYY-MM-DD`, inclusive); absent or null = open-ended. */
  readonly effectiveTo?: string | null;
  readonly sourceRef: string;
  readonly verified: boolean;
  readonly notes?: string | null;
}

export interface ResolvedRuleParam<K extends RuleParamKey> {
  readonly key: K;
  readonly value: Readonly<RuleParamValue<K>>;
  readonly unit: string;
  readonly sourceRef: string;
  readonly verified: boolean;
  readonly origin: 'DEFAULT' | 'OVERRIDE';
  readonly effectiveFrom: string | null;
  readonly effectiveTo: string | null;
}

type RuleParamTable = { readonly [K in RuleParamKey]: RuleParamDefinition<K> };

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    for (const nested of Object.values(value)) deepFreeze(nested);
    Object.freeze(value);
  }
  return value;
}

export const RULE_PARAMS: RuleParamTable = deepFreeze({
  'book.minSheets': {
    key: 'book.minSheets',
    value: 25,
    unit: 'sheets',
    sourceRef: 'DR-001/LR-001',
    verified: true,
    notes: 'Minimum sheets to form a protocol book (Art. 17).',
  },
  'book.validity': {
    key: 'book.validity',
    value: { years: 1, lastDayRule: 'DAY_BEFORE_ANNIVERSARY' },
    unit: 'years',
    sourceRef: 'DR-010/LR-003',
    verified: false,
    notes: 'Last day rule is open (OQ-001); alternative ANNIVERSARY.',
  },
  digitalDelivery: {
    key: 'digitalDelivery',
    value: { days: 15, dayType: 'CALENDAR' },
    unit: 'days',
    sourceRef: 'DR-011/LR-004/LR-005',
    verified: false,
    notes: 'Calendar vs business days is open (OQ-007); calendar is the conservative default.',
  },
  testimonyWindow: {
    key: 'testimonyWindow',
    value: { extraDays: 15, dayType: 'BUSINESS' },
    unit: 'days',
    sourceRef: 'DR-012/LR-003/LR-006/LR-009',
    verified: true,
    notes:
      'Art. 43 as amended by Decreto 788, Art. 5: 15 business days after the book expires; delivering the electronic book ends it.',
  },
  'signature.reservedLines': {
    key: 'signature.reservedLines',
    value: 8,
    unit: 'lines',
    sourceRef: 'DR-020',
    verified: false,
    notes: 'Default lines reserved for signatures; editable per book and instrument.',
  },
  'digitalDelivery.scanDpi': {
    key: 'digitalDelivery.scanDpi',
    value: 200,
    unit: 'dpi',
    sourceRef: 'DR-013/LR-005',
    verified: true,
    notes: 'Exact resolution of the digital delivery PDF.',
  },
});

const isoDate = z.iso.date();

const overrideShape = z.object({
  key: z.string(),
  value: z.unknown(),
  effectiveFrom: isoDate,
  effectiveTo: isoDate.nullish(),
  sourceRef: z.string().min(1),
  verified: z.boolean(),
  notes: z.string().nullish(),
});

function isRuleParamKey(key: string): key is RuleParamKey {
  return Object.hasOwn(RULE_PARAMS, key);
}

interface ValidOverride<K extends RuleParamKey> {
  readonly value: RuleParamValue<K>;
  readonly effectiveFrom: string;
  readonly effectiveTo: string | null;
  readonly sourceRef: string;
  readonly verified: boolean;
}

function parseOverride<K extends RuleParamKey>(key: K, raw: unknown): ValidOverride<K> {
  const shape = overrideShape.safeParse(raw);
  const value = shape.success ? VALUE_SCHEMAS[key].safeParse(shape.data.value) : undefined;
  if (!shape.success || !value?.success) throw new DomainError('PSV-RULE-002', { key });
  const effectiveTo = shape.data.effectiveTo ?? null;
  if (effectiveTo !== null && effectiveTo < shape.data.effectiveFrom) {
    throw new DomainError('PSV-RULE-002', { key });
  }
  return {
    value: value.data as RuleParamValue<K>,
    effectiveFrom: shape.data.effectiveFrom,
    effectiveTo,
    sourceRef: shape.data.sourceRef,
    verified: shape.data.verified,
  };
}

/**
 * Value of a rule parameter on `asOf` (`YYYY-MM-DD`). Among the overrides for `key` in force
 * on that day, the one with the latest `effectiveFrom` wins; with none, the default applies.
 *
 * @throws DomainError PSV-RULE-001 for an unknown key; PSV-RULE-002 for a malformed override
 *   of `key` or two overrides in force with the same `effectiveFrom`.
 * @throws RangeError when `asOf` is not a `YYYY-MM-DD` date.
 */
export function getRuleParam<K extends RuleParamKey>(
  key: K,
  asOf: string,
  overrides: readonly RuleParamOverride[] = [],
): ResolvedRuleParam<K> {
  if (!isRuleParamKey(key)) throw new DomainError('PSV-RULE-001', { key });
  if (!isoDate.safeParse(asOf).success) throw new RangeError('asOf must be a YYYY-MM-DD date');

  const def = RULE_PARAMS[key] as RuleParamDefinition<K>;
  const inForce = overrides
    .filter((raw) => raw.key === key)
    .map((raw) => parseOverride(key, raw))
    .filter((o) => o.effectiveFrom <= asOf && (o.effectiveTo === null || asOf <= o.effectiveTo))
    .sort((a, b) =>
      a.effectiveFrom < b.effectiveFrom ? 1 : a.effectiveFrom > b.effectiveFrom ? -1 : 0,
    );

  const [winner, runnerUp] = inForce;
  if (winner === undefined) {
    return {
      key,
      value: def.value,
      unit: def.unit,
      sourceRef: def.sourceRef,
      verified: def.verified,
      origin: 'DEFAULT',
      effectiveFrom: null,
      effectiveTo: null,
    };
  }
  if (runnerUp?.effectiveFrom === winner.effectiveFrom) {
    throw new DomainError('PSV-RULE-002', { key });
  }
  return {
    key,
    value: deepFreeze(winner.value),
    unit: def.unit,
    sourceRef: winner.sourceRef,
    verified: winner.verified,
    origin: 'OVERRIDE',
    effectiveFrom: winner.effectiveFrom,
    effectiveTo: winner.effectiveTo,
  };
}
