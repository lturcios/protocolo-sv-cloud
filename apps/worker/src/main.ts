import 'reflect-metadata';

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { EnvValidationError } from '@psv/config/env';

import { loadWorkerEnv } from './config/worker-env.js';
import { WorkerModule } from './worker.module.js';

// Local development reads the repo-root .env (scripts run with cwd = apps/worker).
const ROOT_ENV_FILE = resolve(process.cwd(), '../../.env');

async function bootstrap(): Promise<void> {
  if (existsSync(ROOT_ENV_FILE)) process.loadEnvFile(ROOT_ENV_FILE);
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
