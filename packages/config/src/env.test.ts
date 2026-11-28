import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { base64Key, EnvValidationError, loadEnv } from './env.js';

// Base64 fixtures with known decoded lengths: 44 chars + 1 pad = 32 bytes, etc.
const KEY_32 = `${'B'.repeat(43)}=`;
const KEY_16 = `${'B'.repeat(22)}==`;
const KEY_64 = `${'B'.repeat(86)}==`;

// Mirrors the secrets part of the API schema (skill psv-security-privacy).
const apiLikeSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  DATABASE_URL: z.url(),
  JWT_SECRET: base64Key({ minBytes: 32 }),
  MFA_ENC_KEY: base64Key({ exactBytes: 32 }),
});

const validSource = {
  NODE_ENV: 'development',
  DATABASE_URL: 'postgresql://app_user:dev_only_app_user@localhost:5432/psv',
  JWT_SECRET: KEY_32,
  MFA_ENC_KEY: KEY_32,
};

const captureError = (fn: () => unknown): EnvValidationError => {
  try {
    fn();
  } catch (error) {
    if (error instanceof EnvValidationError) return error;
    throw error;
  }
  throw new Error('expected loadEnv to throw');
};

describe('loadEnv', () => {
  it('returns the parsed values when every variable is valid', () => {
    expect(loadEnv(apiLikeSchema, validSource)).toEqual(validSource);
  });

  it('names the missing variable when JWT_SECRET is absent', () => {
    const withoutJwt = Object.fromEntries(
      Object.entries(validSource).filter(([name]) => name !== 'JWT_SECRET'),
    );
    const error = captureError(() => loadEnv(apiLikeSchema, withoutJwt));
    expect(error.message).toContain('JWT_SECRET');
    expect(error.message).toMatch(/missing/i);
    expect(error.issues).toEqual([{ variable: 'JWT_SECRET', message: 'missing' }]);
  });

  it('treats an empty value as missing', () => {
    const error = captureError(() => loadEnv(apiLikeSchema, { ...validSource, JWT_SECRET: '' }));
    expect(error.issues).toEqual([{ variable: 'JWT_SECRET', message: 'missing' }]);
  });

  it('reports every invalid variable at once', () => {
    const error = captureError(() =>
      loadEnv(apiLikeSchema, { ...validSource, NODE_ENV: 'staging', DATABASE_URL: 'not a url' }),
    );
    expect(error.issues.map((issue) => issue.variable)).toEqual(['NODE_ENV', 'DATABASE_URL']);
  });

  it('never echoes the received values in the error message', () => {
    const leakedSecret = 'super-secret-value-that-must-not-leak';
    const error = captureError(() =>
      loadEnv(apiLikeSchema, {
        ...validSource,
        JWT_SECRET: leakedSecret,
        DATABASE_URL: `postgresql://u:${leakedSecret}`,
      }),
    );
    expect(error.message).not.toContain(leakedSecret);
    expect(JSON.stringify(error.issues)).not.toContain(leakedSecret);
  });

  it('ignores variables the schema does not declare', () => {
    expect(loadEnv(apiLikeSchema, { ...validSource, PATH: '/usr/bin' })).toEqual(validSource);
  });
});

describe('base64Key', () => {
  it('accepts a key of exactly the required length', () => {
    expect(base64Key({ exactBytes: 32 }).safeParse(KEY_32).success).toBe(true);
  });

  it('rejects a key of the wrong length', () => {
    expect(base64Key({ exactBytes: 32 }).safeParse(KEY_16).success).toBe(false);
    expect(base64Key({ minBytes: 32 }).safeParse(KEY_16).success).toBe(false);
  });

  it('accepts a longer key when only a minimum is required', () => {
    expect(base64Key({ minBytes: 32 }).safeParse(KEY_64).success).toBe(true);
  });

  it('rejects the .env.example markers', () => {
    expect(
      base64Key({ exactBytes: 32 }).safeParse('<generate-32-random-bytes-base64>').success,
    ).toBe(false);
  });

  it('requires exactly one of minBytes or exactBytes', () => {
    expect(() => base64Key({})).toThrow();
    expect(() => base64Key({ minBytes: 32, exactBytes: 32 })).toThrow();
  });
});
