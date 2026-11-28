import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';

import { configureApp } from '../app.setup.js';
import { HealthModule } from './health.module.js';
import type { HealthIndicator } from './health.types.js';

const indicator = (name: HealthIndicator['name'], ok: boolean): HealthIndicator => ({
  name,
  check: () => (ok ? Promise.resolve() : Promise.reject(new Error('down'))),
});

const startApp = async (indicators: HealthIndicator[]): Promise<INestApplication> => {
  const moduleRef = await Test.createTestingModule({
    imports: [HealthModule.register({ indicators, timeoutMs: 1000 })],
  }).compile();
  const app = configureApp(moduleRef.createNestApplication());
  await app.init();
  return app;
};

describe('GET /api/v1/health', () => {
  let app: INestApplication | undefined;

  afterEach(async () => {
    await app?.close();
  });

  it('answers 200 with every dependency up', async () => {
    app = await startApp([indicator('db', true), indicator('redis', true), indicator('s3', true)]);
    const response = await request(app.getHttpServer()).get('/api/v1/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', db: 'up', redis: 'up', s3: 'up' });
  });

  it('answers 503 and names the dependency that is down', async () => {
    app = await startApp([indicator('db', false), indicator('redis', true), indicator('s3', true)]);
    const response = await request(app.getHttpServer()).get('/api/v1/health');
    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: 'error', db: 'down', redis: 'up', s3: 'up' });
  });
});
