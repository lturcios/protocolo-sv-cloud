import { describe, expect, it } from 'vitest';

import { HealthService } from './health.service.js';
import type { HealthIndicator } from './health.types.js';

const up = (name: HealthIndicator['name']): HealthIndicator => ({
  name,
  check: () => Promise.resolve(),
});
const down = (name: HealthIndicator['name']): HealthIndicator => ({
  name,
  check: () => Promise.reject(new Error('connection refused')),
});
const hanging = (name: HealthIndicator['name']): HealthIndicator => ({
  name,
  // Never settles: simulates a dependency that does not answer.
  check: () => new Promise<void>(() => undefined),
});

describe('HealthService', () => {
  it('reports ok when every dependency is up', async () => {
    const service = new HealthService([up('db'), up('redis'), up('s3')], 1000);
    await expect(service.check()).resolves.toEqual({
      status: 'ok',
      db: 'up',
      redis: 'up',
      s3: 'up',
    });
  });

  it('reports error and marks the failing dependency down', async () => {
    const service = new HealthService([up('db'), down('redis'), up('s3')], 1000);
    await expect(service.check()).resolves.toEqual({
      status: 'error',
      db: 'up',
      redis: 'down',
      s3: 'up',
    });
  });

  it('marks a dependency down when it does not answer within the timeout', async () => {
    const service = new HealthService([up('db'), up('redis'), hanging('s3')], 20);
    await expect(service.check()).resolves.toEqual({
      status: 'error',
      db: 'up',
      redis: 'up',
      s3: 'down',
    });
  });
});
