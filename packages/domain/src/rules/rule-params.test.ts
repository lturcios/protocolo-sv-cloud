import { describe, expect, it } from 'vitest';
import {
  DomainError,
  getRuleParam,
  RULE_PARAMS,
  type RuleParamKey,
  type RuleParamOverride,
} from '../index.js';

const override = (patch: Partial<RuleParamOverride> = {}): RuleParamOverride => ({
  key: 'digitalDelivery',
  value: { days: 10, dayType: 'BUSINESS' },
  effectiveFrom: '2027-01-01',
  sourceRef: 'LR-004',
  verified: true,
  ...patch,
});

const expectDomainError = (fn: () => unknown, code: string): DomainError => {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(DomainError);
    expect((error as DomainError).code).toBe(code);
    return error as DomainError;
  }
  throw new Error(`expected DomainError ${code}`);
};

describe('RULE_PARAMS', () => {
  it('S6: every parameter has a DR-/LR- sourceRef and a verified flag', () => {
    const entries = Object.entries(RULE_PARAMS);
    expect(entries.length).toBeGreaterThan(0);
    for (const [key, param] of entries) {
      expect(param.key).toBe(key);
      expect(param.sourceRef).toMatch(/^(DR|LR)-\d{3}(\/(DR|LR)-\d{3})*$/);
      expect(typeof param.verified).toBe('boolean');
      expect(param.unit.length).toBeGreaterThan(0);
    }
  });

  it('holds the defaults documented in docs/07 and the psv-notarial-domain skill', () => {
    expect(RULE_PARAMS['book.minSheets']).toMatchObject({
      value: 25,
      sourceRef: 'DR-001/LR-001',
      verified: true,
    });
    expect(RULE_PARAMS['book.validity']).toMatchObject({
      value: { years: 1, lastDayRule: 'DAY_BEFORE_ANNIVERSARY' },
      sourceRef: 'DR-010/LR-003',
      verified: false,
    });
    expect(RULE_PARAMS.digitalDelivery).toMatchObject({
      value: { days: 15, dayType: 'CALENDAR' },
      sourceRef: 'DR-011/LR-004/LR-005',
      verified: false,
    });
    expect(RULE_PARAMS.testimonyWindow).toMatchObject({
      value: { extraDays: 15, dayType: 'BUSINESS' },
      sourceRef: 'DR-012/LR-003/LR-006/LR-009',
      verified: true,
    });
    expect(RULE_PARAMS['signature.reservedLines']).toMatchObject({
      value: 8,
      sourceRef: 'DR-020',
      verified: false,
    });
    expect(RULE_PARAMS['digitalDelivery.scanDpi']).toMatchObject({
      value: 200,
      sourceRef: 'DR-013/LR-005',
      verified: true,
    });
  });

  it('cannot be mutated by callers', () => {
    expect(Object.isFrozen(RULE_PARAMS)).toBe(true);
    expect(Object.isFrozen(RULE_PARAMS['book.validity'])).toBe(true);
    expect(Object.isFrozen(RULE_PARAMS['book.validity'].value)).toBe(true);
  });
});

describe('getRuleParam', () => {
  it('returns the default when there are no overrides', () => {
    expect(getRuleParam('digitalDelivery', '2026-11-28')).toEqual({
      key: 'digitalDelivery',
      value: { days: 15, dayType: 'CALENDAR' },
      unit: RULE_PARAMS.digitalDelivery.unit,
      sourceRef: 'DR-011/LR-004/LR-005',
      verified: false,
      origin: 'DEFAULT',
      effectiveFrom: null,
      effectiveTo: null,
    });
  });

  it('S7: uses the default for a date before the override effectiveFrom', () => {
    const result = getRuleParam('digitalDelivery', '2026-12-31', [override()]);
    expect(result.origin).toBe('DEFAULT');
    expect(result.value).toEqual({ days: 15, dayType: 'CALENDAR' });
  });

  it('uses the override from its effectiveFrom date on', () => {
    expect(getRuleParam('digitalDelivery', '2027-01-01', [override()])).toEqual({
      key: 'digitalDelivery',
      value: { days: 10, dayType: 'BUSINESS' },
      unit: RULE_PARAMS.digitalDelivery.unit,
      sourceRef: 'LR-004',
      verified: true,
      origin: 'OVERRIDE',
      effectiveFrom: '2027-01-01',
      effectiveTo: null,
    });
  });

  it('treats effectiveTo as the last day the override applies', () => {
    const bounded = [override({ effectiveTo: '2027-06-30' })];
    expect(getRuleParam('digitalDelivery', '2027-06-30', bounded).origin).toBe('OVERRIDE');
    expect(getRuleParam('digitalDelivery', '2027-07-01', bounded).origin).toBe('DEFAULT');
  });

  it('accepts a null effectiveTo as open-ended (database rows)', () => {
    const open = [override({ effectiveTo: null })];
    expect(getRuleParam('digitalDelivery', '2099-01-01', open).origin).toBe('OVERRIDE');
  });

  it('picks the override with the latest effectiveFrom among those in force', () => {
    const overrides = [
      override({ effectiveFrom: '2027-01-01', value: { days: 10, dayType: 'BUSINESS' } }),
      override({ effectiveFrom: '2028-01-01', value: { days: 20, dayType: 'CALENDAR' } }),
      override({ effectiveFrom: '2029-01-01', value: { days: 30, dayType: 'CALENDAR' } }),
    ];
    expect(getRuleParam('digitalDelivery', '2028-05-05', overrides).value).toEqual({
      days: 20,
      dayType: 'CALENDAR',
    });
  });

  it('ignores overrides for other keys', () => {
    const other = [override({ key: 'book.minSheets', value: 30 })];
    expect(getRuleParam('digitalDelivery', '2027-05-05', other).origin).toBe('DEFAULT');
  });

  it('S8: throws DomainError PSV-RULE-001 for an unknown parameter', () => {
    const error = expectDomainError(
      () => getRuleParam('book.maxSheets' as RuleParamKey, '2026-11-28'),
      'PSV-RULE-001',
    );
    expect(error.details).toEqual({ key: 'book.maxSheets' });
  });

  it.each([
    ['a value of the wrong type', override({ value: '15' })],
    ['a value outside its schema', override({ value: { days: -1, dayType: 'CALENDAR' } })],
    ['an unknown dayType', override({ value: { days: 15, dayType: 'WEEKDAY' } })],
    ['extra value fields', override({ value: { days: 15, dayType: 'CALENDAR', hours: 1 } })],
    ['a malformed effectiveFrom', override({ effectiveFrom: '01/01/2027' })],
    ['effectiveTo before effectiveFrom', override({ effectiveTo: '2026-12-31' })],
    ['an empty sourceRef', override({ sourceRef: '' })],
  ])('throws DomainError PSV-RULE-002 for an override with %s', (_label, bad) => {
    const error = expectDomainError(
      () => getRuleParam('digitalDelivery', '2027-05-05', [bad]),
      'PSV-RULE-002',
    );
    expect(error.details).toEqual({ key: 'digitalDelivery' });
  });

  it('throws DomainError PSV-RULE-002 when two overrides in force share effectiveFrom', () => {
    const tied = [override(), override({ value: { days: 20, dayType: 'CALENDAR' } })];
    expectDomainError(() => getRuleParam('digitalDelivery', '2027-05-05', tied), 'PSV-RULE-002');
  });

  it.each(['28/11/2026', '2026-13-01', ''])('rejects asOf %j with RangeError', (asOf) => {
    expect(() => getRuleParam('digitalDelivery', asOf)).toThrow(RangeError);
  });
});
