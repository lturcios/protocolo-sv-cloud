import { describe, expect, it } from 'vitest';
import { DOMAIN_ERROR_AREAS, DOMAIN_ERROR_LIST, DOMAIN_ERRORS, DomainError } from './index.js';

const HTTP_STATUSES = [400, 401, 403, 404, 409, 422, 429, 500];

describe('DomainError', () => {
  it('carries the code, i18n key and HTTP status from the catalog', () => {
    const error = new DomainError('PSV-RULE-001', { key: 'book.maxSheets' });
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('DomainError');
    expect(error.code).toBe('PSV-RULE-001');
    expect(error.i18nKey).toBe(DOMAIN_ERRORS['PSV-RULE-001'].i18nKey);
    expect(error.httpStatus).toBe(DOMAIN_ERRORS['PSV-RULE-001'].httpStatus);
    expect(error.details).toEqual({ key: 'book.maxSheets' });
    expect(error.message).toContain('PSV-RULE-001');
  });

  it('leaves details undefined when none are given', () => {
    expect(new DomainError('PSV-RULE-002').details).toBeUndefined();
  });
});

describe('DOMAIN_ERROR_AREAS', () => {
  it('lists the initial areas', () => {
    expect([...DOMAIN_ERROR_AREAS]).toEqual([
      'AUTH',
      'BOOK',
      'SHEET',
      'INSTR',
      'LINE',
      'PRT',
      'AMD',
      'CLI',
      'TPL',
      'CALC',
      'RULE',
      'AUD',
    ]);
  });
});

describe('domain error catalog', () => {
  it('S18: every code is unique', () => {
    const codes = DOMAIN_ERROR_LIST.map((entry) => entry.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('every i18n key is unique', () => {
    const keys = DOMAIN_ERROR_LIST.map((entry) => entry.i18nKey);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('S19: every code has an httpStatus and an i18nKey', () => {
    expect(DOMAIN_ERROR_LIST.length).toBeGreaterThan(0);
    for (const entry of DOMAIN_ERROR_LIST) {
      expect(HTTP_STATUSES, entry.code).toContain(entry.httpStatus);
      expect(entry.i18nKey, entry.code).toMatch(/^errors\.[a-z]+\.[a-zA-Z]+$/);
    }
  });

  it('uses PSV-<AREA>-<NNN> with a known area and an i18n key under that area', () => {
    for (const { code, i18nKey } of DOMAIN_ERROR_LIST) {
      const match = /^PSV-([A-Z]+)-(\d{3})$/.exec(code);
      expect(match, code).not.toBeNull();
      const area = match?.[1] ?? '';
      expect(DOMAIN_ERROR_AREAS as readonly string[], code).toContain(area);
      expect(i18nKey.startsWith(`errors.${area.toLowerCase()}.`), code).toBe(true);
    }
  });

  it('exposes the same entries as a code → entry map', () => {
    expect(Object.keys(DOMAIN_ERRORS)).toEqual(DOMAIN_ERROR_LIST.map((entry) => entry.code));
    for (const { code, httpStatus, i18nKey } of DOMAIN_ERROR_LIST) {
      expect(DOMAIN_ERRORS[code]).toEqual({ httpStatus, i18nKey });
    }
    expect(Object.isFrozen(DOMAIN_ERRORS)).toBe(true);
  });

  it.each([
    ['PSV-AUTH-004', 403],
    ['PSV-BOOK-001', 422],
    ['PSV-BOOK-004', 409],
    ['PSV-INSTR-010', 422],
    ['PSV-INSTR-020', 409],
    ['PSV-LINE-001', 409],
    ['PSV-PRT-002', 500],
    ['PSV-TPL-001', 422],
    ['PSV-AUD-001', 409],
    ['PSV-RULE-001', 500],
    ['PSV-RULE-002', 500],
  ] as const)('keeps %s, already cited by the backlog, with HTTP %i', (code, status) => {
    expect(DOMAIN_ERRORS[code].httpStatus).toBe(status);
  });
});
