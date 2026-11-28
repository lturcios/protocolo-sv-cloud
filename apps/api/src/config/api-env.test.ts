import { EnvValidationError } from '@psv/config/env';
import { describe, expect, it } from 'vitest';

import { loadApiEnv } from './api-env.js';

const KEY_32 = `${'B'.repeat(43)}=`;

const validSource = {
  NODE_ENV: 'development',
  APP_URL: 'http://localhost:5173',
  API_URL: 'http://localhost:3000',
  DATABASE_URL: 'postgresql://app_user:dev_only_app_user@localhost:5432/psv',
  REDIS_URL: 'redis://localhost:6379',
  S3_ENDPOINT: 'http://localhost:9000',
  S3_BUCKET: 'psv-dev',
  S3_ACCESS_KEY: 'psv-dev',
  S3_SECRET_KEY: 'dev_only_minio_password',
  S3_REGION: 'us-east-1',
  SMTP_URL: 'smtp://localhost:1025',
  MAIL_FROM: 'Protocolo SV Cloud <no-reply@localhost>',
  JWT_SECRET: KEY_32,
  MFA_ENC_KEY: KEY_32,
  FILE_KEK: KEY_32,
  TZ_DISPLAY: 'America/El_Salvador',
};

describe('loadApiEnv', () => {
  it('parses a complete environment and derives the port from API_URL', () => {
    const env = loadApiEnv(validSource);
    expect(env.JWT_SECRET).toBe(KEY_32);
    expect(env.port).toBe(3000);
  });

  it('fails naming JWT_SECRET when it is missing', () => {
    const withoutJwt = Object.fromEntries(
      Object.entries(validSource).filter(([name]) => name !== 'JWT_SECRET'),
    );
    expect(() => loadApiEnv(withoutJwt)).toThrow(EnvValidationError);
    expect(() => loadApiEnv(withoutJwt)).toThrow(/JWT_SECRET: missing/);
  });
});
