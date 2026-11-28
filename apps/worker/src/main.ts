import 'reflect-metadata';

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { EnvValidationError } from '@psv/config/env';

import { loadWorkerEnv } from './config/worker-env.js';
import { WorkerModule } from './worker.module.js';

// Local development reads the repo-root .env (scripts run with cwd = apps/worker).
// Production never reads a file: variables come only from the container environment.
const ROOT_ENV_FILE = resolve(process.cwd(), '../../.env');
const shouldLoadEnvFile = (): boolean =>
  process.env['NODE_ENV'] !== 'production' && existsSync(ROOT_ENV_FILE);

async function bootstrap(): Promise<void> {
  if (shouldLoadEnvFile()) process.loadEnvFile(ROOT_ENV_FILE);
  const env = loadWorkerEnv(process.env);
  const app = await NestFactory.createApplicationContext(WorkerModule.register(env));
  app.enableShutdownHooks();
}

bootstrap().catch((error: unknown) => {
  const logger = new Logger('Bootstrap');
  // EnvValidationError only names variables, never values (docs/11).
  logger.error(error instanceof EnvValidationError ? error.message : error);
  process.exit(1);
});
