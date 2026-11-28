// Test-mode settings for the servers Playwright starts. Dedicated ports so e2e never collides
// with `pnpm dev` (3000/5173) or other local projects; override with E2E_API_PORT / E2E_WEB_PORT.
const API_PORT = Number(process.env['E2E_API_PORT'] ?? 3001);
const WEB_PORT = Number(process.env['E2E_WEB_PORT'] ?? 4173);

export const E2E_API_URL = `http://localhost:${String(API_PORT)}`;
export const E2E_WEB_URL = `http://localhost:${String(WEB_PORT)}`;
export { API_PORT, WEB_PORT };

// Throwaway test-only values (not secrets): 32 bytes of base64, local dev services.
const TEST_KEY = `${'E'.repeat(43)}=`;

export const API_TEST_ENV: Record<string, string> = {
  NODE_ENV: 'test',
  APP_URL: E2E_WEB_URL,
  API_URL: E2E_API_URL,
  // Override when local Postgres is not on 5432 (e.g. PSV_POSTGRES_PORT=5433).
  DATABASE_URL:
    process.env['E2E_DATABASE_URL'] ?? 'postgresql://app_user:dev_only_app_user@localhost:5432/psv',
  REDIS_URL: 'redis://localhost:6379',
  S3_ENDPOINT: 'http://localhost:9000',
  S3_BUCKET: 'psv-dev',
  S3_ACCESS_KEY: 'psv-dev',
  S3_SECRET_KEY: 'dev_only_minio_password',
  S3_REGION: 'us-east-1',
  SMTP_URL: 'smtp://localhost:1025',
  MAIL_FROM: 'Protocolo SV Cloud <no-reply@localhost>',
  JWT_SECRET: TEST_KEY,
  MFA_ENC_KEY: TEST_KEY,
  FILE_KEK: TEST_KEY,
  TZ_DISPLAY: 'America/El_Salvador',
};
