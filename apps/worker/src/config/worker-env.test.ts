import { describe, expect, it } from 'vitest';

import { loadWorkerEnv } from './worker-env.js';

describe('loadWorkerEnv', () => {
  it('parses the variables the worker needs', () => {
    expect(loadWorkerEnv({ NODE_ENV: 'test', REDIS_URL: 'redis://localhost:6379' })).toEqual({
      NODE_ENV: 'test',
      REDIS_URL: 'redis://localhost:6379',
    });
  });

  it('names REDIS_URL when it is missing', () => {
    expect(() => loadWorkerEnv({ NODE_ENV: 'test' })).toThrow(/REDIS_URL: missing/);
  });
});
