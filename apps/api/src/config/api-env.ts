import { base64Key, loadEnv, type EnvSource } from '@psv/config/env';
import { z } from 'zod';

const DEFAULT_PORT = 3000;

export const apiEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  APP_URL: z.url(),
  API_URL: z.url(),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  S3_ENDPOINT: z.url(),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY: z.string().min(1),
  S3_SECRET_KEY: z.string().min(1),
  S3_REGION: z.string().min(1),
  SMTP_URL: z.url(),
  MAIL_FROM: z.string().min(1),
  JWT_SECRET: base64Key({ minBytes: 32 }),
  MFA_ENC_KEY: base64Key({ exactBytes: 32 }),
  FILE_KEK: base64Key({ exactBytes: 32 }),
  TZ_DISPLAY: z.string().min(1),
});

export type ApiEnv = z.output<typeof apiEnvSchema> & { readonly port: number };

/** Injection token for the validated API environment. */
export const API_ENV = Symbol('API_ENV');

/** Validates the API environment; throws EnvValidationError naming every bad variable. */
export function loadApiEnv(source: EnvSource): ApiEnv {
  const env = loadEnv(apiEnvSchema, source);
  const port = Number(new URL(env.API_URL).port || DEFAULT_PORT);
  return { ...env, port };
}
