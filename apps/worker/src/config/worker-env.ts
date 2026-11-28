import { loadEnv, type EnvSource } from '@psv/config/env';
import { z } from 'zod';

// Grows with each job: DATABASE_URL, DATABASE_URL_SYSTEM, S3_* arrive with the processors.
export const workerEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  REDIS_URL: z.url(),
});

export type WorkerEnv = z.output<typeof workerEnvSchema>;

export const WORKER_ENV = Symbol('WORKER_ENV');

export function loadWorkerEnv(source: EnvSource): WorkerEnv {
  return loadEnv(workerEnvSchema, source);
}
