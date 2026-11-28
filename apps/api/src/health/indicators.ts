import { HeadBucketCommand } from '@aws-sdk/client-s3';

import type { HealthIndicator } from './health.types.js';

// Minimal client shapes: PrismaService, ioredis and S3Client satisfy them, and tests use fakes.
export interface SqlClient {
  $queryRaw(query: TemplateStringsArray, ...values: unknown[]): Promise<unknown>;
}
export interface PingClient {
  ping(): Promise<string>;
}
export interface BucketClient {
  send(command: HeadBucketCommand): Promise<unknown>;
}

export const databaseIndicator = (client: SqlClient): HealthIndicator => ({
  name: 'db',
  check: async () => {
    await client.$queryRaw`SELECT 1`;
  },
});

export const redisIndicator = (client: PingClient): HealthIndicator => ({
  name: 'redis',
  check: async () => {
    const reply = await client.ping();
    if (reply !== 'PONG') throw new Error('unexpected PING reply from redis');
  },
});

export const s3Indicator = (client: BucketClient, bucket: string): HealthIndicator => ({
  name: 's3',
  check: async () => {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
  },
});
