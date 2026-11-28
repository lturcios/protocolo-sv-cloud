import { HeadBucketCommand } from '@aws-sdk/client-s3';
import { describe, expect, it } from 'vitest';

import { databaseIndicator, redisIndicator, s3Indicator } from './indicators.js';

describe('databaseIndicator', () => {
  it('runs SELECT 1 through the client', async () => {
    const queries: string[] = [];
    const indicator = databaseIndicator({
      $queryRaw: (strings: TemplateStringsArray) => {
        queries.push(strings.join('?'));
        return Promise.resolve([{ '?column?': 1 }]);
      },
    });
    expect(indicator.name).toBe('db');
    await expect(indicator.check()).resolves.toBeUndefined();
    expect(queries).toEqual(['SELECT 1']);
  });

  it('rejects when the query fails', async () => {
    const indicator = databaseIndicator({
      $queryRaw: () => Promise.reject(new Error('connection refused')),
    });
    await expect(indicator.check()).rejects.toThrow('connection refused');
  });
});

describe('redisIndicator', () => {
  it('resolves when PING answers PONG', async () => {
    const indicator = redisIndicator({ ping: () => Promise.resolve('PONG') });
    expect(indicator.name).toBe('redis');
    await expect(indicator.check()).resolves.toBeUndefined();
  });

  it('rejects on an unexpected reply', async () => {
    const indicator = redisIndicator({ ping: () => Promise.resolve('LOADING') });
    await expect(indicator.check()).rejects.toThrow('unexpected');
  });
});

describe('s3Indicator', () => {
  it('sends HeadBucket for the configured bucket', async () => {
    const sent: unknown[] = [];
    const indicator = s3Indicator(
      {
        send: (command: HeadBucketCommand) => {
          sent.push(command);
          return Promise.resolve({});
        },
      },
      'psv-dev',
    );
    expect(indicator.name).toBe('s3');
    await expect(indicator.check()).resolves.toBeUndefined();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toBeInstanceOf(HeadBucketCommand);
    expect((sent[0] as HeadBucketCommand).input).toEqual({ Bucket: 'psv-dev' });
  });
});
