import { describe, expect, it } from 'vitest';
import { duiCheckDigit, duiIssue, formatDui, isValidDui, normalizeDui } from './index.js';

// All DUI numbers in tests are fictional and built with the DR-060 algorithm.

describe('duiCheckDigit', () => {
  it('applies weights 9..2 and v = (10 - (sum mod 10)) mod 10', () => {
    // 0·9 + 1·8 + 2·7 + 3·6 + 4·5 + 5·4 + 6·3 + 7·2 = 112 → v = 8
    expect(duiCheckDigit('01234567')).toBe(8);
    // 1·9 + 2·8 + 3·7 + 4·6 + 5·5 + 6·4 + 7·3 + 8·2 = 156 → v = 4
    expect(duiCheckDigit('12345678')).toBe(4);
    expect(duiCheckDigit('00000000')).toBe(0);
  });

  it('rejects anything but 8 digits', () => {
    expect(() => duiCheckDigit('1234567')).toThrow(RangeError);
    expect(() => duiCheckDigit('1234567a')).toThrow(RangeError);
  });
});

describe('isValidDui', () => {
  it('S16: rejects 00000000-0 even though its check digit matches (number 0 was never issued)', () => {
    expect(duiCheckDigit('00000000')).toBe(0);
    expect(isValidDui('00000000-0')).toBe(false);
  });

  it('S16: accepts 00000001-8, the first DUI number issued', () => {
    expect(isValidDui('00000001-8')).toBe(true);
  });

  it('accepts a number whose check digit matches', () => {
    expect(isValidDui('01234567-8')).toBe(true);
    expect(isValidDui('12345678-4')).toBe(true);
  });

  it('rejects a wrong check digit', () => {
    expect(isValidDui('01234567-9')).toBe(false);
    expect(isValidDui('12345678-0')).toBe(false);
  });

  it.each(['012345678', '0123456-78', '01234567 - 8', ' 01234567-8', '0123456a-8', ''])(
    'requires the exact ########-# format: %j',
    (value) => {
      expect(isValidDui(value)).toBe(false);
    },
  );
});

describe('duiIssue', () => {
  it('returns null for a valid DUI', () => {
    expect(duiIssue('01234567-8')).toBeNull();
  });

  it('reports FORMAT, ZERO_NUMBER or CHECK_DIGIT', () => {
    expect(duiIssue('012345678')).toBe('FORMAT');
    expect(duiIssue('00000000-0')).toBe('ZERO_NUMBER');
    expect(duiIssue('00000000-5')).toBe('ZERO_NUMBER');
    expect(duiIssue('01234567-9')).toBe('CHECK_DIGIT');
  });
});

describe('normalizeDui', () => {
  it('S14: formats 9 bare digits as ########-#', () => {
    expect(normalizeDui('012345678')).toBe('01234567-8');
  });

  it('removes spaces and hyphens typed by the user', () => {
    expect(normalizeDui(' 01234567 - 8 ')).toBe('01234567-8');
    expect(normalizeDui('0123-4567-8')).toBe('01234567-8');
    expect(normalizeDui('01234567-8')).toBe('01234567-8');
  });

  it('does not check the verifier digit', () => {
    expect(normalizeDui('012345679')).toBe('01234567-9');
  });

  it.each(['01234567', '0123456789', '0123456a8', '01.234.567-8', ''])(
    'returns null when 9 digits do not remain: %j',
    (value) => {
      expect(normalizeDui(value)).toBeNull();
    },
  );
});

describe('formatDui', () => {
  it('inserts the hyphen before the last digit', () => {
    expect(formatDui('012345678')).toBe('01234567-8');
  });

  it.each(['01234567-8', '01234567', 'abcdefghi'])('rejects %j with RangeError', (value) => {
    expect(() => formatDui(value)).toThrow(RangeError);
  });
});
