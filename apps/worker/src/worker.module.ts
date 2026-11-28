import { Logger, Module, type DynamicModule } from '@nestjs/common';
import { Redis } from 'ioredis';

import { WORKER_ENV, type WorkerEnv } from './config/worker-env.js';
import { REDIS_CLIENT, RedisConnection, WORKER_LOGGER } from './redis/redis-connection.js';

@Module({})
export class WorkerModule {
  static register(env: WorkerEnv): DynamicModule {
    return {
      module: WorkerModule,
      providers: [
        { provide: WORKER_ENV, useValue: env },
        { provide: WORKER_LOGGER, useValue: new Logger('Worker') },
        {
          provide: REDIS_CLIENT,
          useFactory: () => {
            // BullMQ requires maxRetriesPerRequest: null on its connections.
            const client = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
            const logger = new Logger('Redis');
            // Log only the message: no connection string, no unhandled-error stack traces.
            client.on('error', (error: Error) => {
              logger.warn(`redis connection error: ${error.message}`);
            });
            return client;
          },
        },
        RedisConnection,
      ],
    };
  }
}
