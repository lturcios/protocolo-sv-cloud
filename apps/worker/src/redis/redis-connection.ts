import {
  Inject,
  Injectable,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';

export const REDIS_CLIENT = Symbol('REDIS_CLIENT');
export const WORKER_LOGGER = Symbol('WORKER_LOGGER');

export interface WorkerRedisClient {
  ping(): Promise<string>;
  quit(): Promise<string>;
}

export interface WorkerLogger {
  log(message: string): void;
}

/** Verifies the Redis connection at startup (BullMQ queues will share it) and closes it on exit. */
@Injectable()
export class RedisConnection implements OnApplicationBootstrap, OnModuleDestroy {
  // Explicit @Inject tokens: Vitest (esbuild) does not emit decorator type metadata.
  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: WorkerRedisClient,
    @Inject(WORKER_LOGGER) private readonly logger: WorkerLogger,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const reply = await this.redis.ping();
    if (reply !== 'PONG') throw new Error('unexpected PING reply from redis');
    this.logger.log('Worker connected to Redis');
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit();
  }
}
