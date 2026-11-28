import type { S3Client } from '@aws-sdk/client-s3';
import { Module, type DynamicModule } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { API_ENV, type ApiEnv } from './config/api-env.js';
import { HealthModule } from './health/health.module.js';
import { databaseIndicator, redisIndicator, s3Indicator } from './health/indicators.js';
import { InfraModule, REDIS_CLIENT, S3_CLIENT } from './infra/infra.module.js';
import { PrismaService } from './infra/prisma.service.js';

const HEALTH_TIMEOUT_MS = 2000;

@Module({})
export class AppModule {
  static register(env: ApiEnv): DynamicModule {
    return {
      module: AppModule,
      imports: [
        InfraModule.register(env),
        HealthModule.register({
          timeoutMs: HEALTH_TIMEOUT_MS,
          indicators: {
            inject: [PrismaService, REDIS_CLIENT, S3_CLIENT, API_ENV],
            useFactory: (prisma: PrismaService, redis: Redis, s3: S3Client, apiEnv: ApiEnv) => [
              databaseIndicator(prisma),
              redisIndicator(redis),
              s3Indicator(s3, apiEnv.S3_BUCKET),
            ],
          },
        }),
      ],
    };
  }
}
