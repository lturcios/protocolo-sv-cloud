import 'reflect-metadata';

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { EnvValidationError } from '@psv/config/env';

import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { loadApiEnv } from './config/api-env.js';

// Local development reads the repo-root .env (scripts run with cwd = apps/api).
// In containers the file does not exist and variables come from the environment.
const ROOT_ENV_FILE = resolve(process.cwd(), '../../.env');

async function bootstrap(): Promise<void> {
  if (existsSync(ROOT_ENV_FILE)) process.loadEnvFile(ROOT_ENV_FILE);
  const env = loadApiEnv(process.env);
  const app = configureApp(await NestFactory.create(AppModule.register(env)));
  app.enableShutdownHooks();
  await app.listen(env.port);
  new Logger('Bootstrap').log(`API listening on port ${String(env.port)}`);
}

bootstrap().catch((error: unknown) => {
  const logger = new Logger('Bootstrap');
  // EnvValidationError only names variables, never values (docs/11).
  logger.error(error instanceof EnvValidationError ? error.message : error);
  process.exit(1);
});
