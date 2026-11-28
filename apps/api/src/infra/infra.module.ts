import { S3Client } from '@aws-sdk/client-s3';
import {
  Inject,
  Injectable,
  Logger,
  Module,
  type DynamicModule,
  type OnModuleDestroy,
} from '@nestjs/common';
import { Redis } from 'ioredis';

import { API_ENV, type ApiEnv } from '../config/api-env.js';
import { PrismaService } from './prisma.service.js';

export const REDIS_CLIENT = Symbol('REDIS_CLIENT');
export const S3_CLIENT = Symbol('S3_CLIENT');

/** Closes the shared Redis and S3 clients when the app shuts down. */
@Injectable()
class InfraShutdown implements OnModuleDestroy {
  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @Inject(S3_CLIENT) private readonly s3: S3Client,
  ) {}

  async onModuleDestroy(): Promise<void> {
    this.s3.destroy();
    await this.redis.quit().catch(() => undefined);
  }
}

const createRedis = (env: ApiEnv): Redis => {
  const logger = new Logger('Redis');
  // Fail fast while disconnected so /health reports "down" instead of queueing commands.
  const client = new Redis(env.REDIS_URL, { enableOfflineQueue: false, maxRetriesPerRequest: 1 });
  client.on('error', (error: Error) => {
    logger.warn(`redis connection error: ${error.message}`);
  });
  return client;
};

const createS3 = (env: ApiEnv): S3Client =>
  new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    forcePathStyle: true,
    credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
  });

/** Shared infrastructure clients built from the validated environment. */
@Module({})
export class InfraModule {
  static register(env: ApiEnv): DynamicModule {
    return {
      module: InfraModule,
      global: true,
      providers: [
        { provide: API_ENV, useValue: env },
        PrismaService,
        { provide: REDIS_CLIENT, useFactory: () => createRedis(env) },
        { provide: S3_CLIENT, useFactory: () => createS3(env) },
        InfraShutdown,
      ],
      exports: [API_ENV, PrismaService, REDIS_CLIENT, S3_CLIENT],
    };
  }
}
