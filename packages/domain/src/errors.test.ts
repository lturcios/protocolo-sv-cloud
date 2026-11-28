import { describe, expect, it } from 'vitest';
import { DOMAIN_ERRORS, DomainError } from './index.js';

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

  it('uses the PSV-<AREA>-<NNN> code format with an i18n key and HTTP status', () => {
    for (const [code, entry] of Object.entries(DOMAIN_ERRORS)) {
      expect(code).toMatch(/^PSV-[A-Z]+-\d{3}$/);
      expect(entry.i18nKey).toMatch(/^errors\./);
      expect(entry.httpStatus).toBeGreaterThanOrEqual(400);
    }
  });
});
