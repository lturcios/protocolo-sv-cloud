import { describe, expect, it } from 'vitest';

import { RedisConnection } from './redis-connection.js';

describe('RedisConnection', () => {
  it('pings redis on bootstrap and reports the connection', async () => {
    const logs: string[] = [];
    const connection = new RedisConnection(
      { ping: () => Promise.resolve('PONG'), quit: () => Promise.resolve('OK') },
      { log: (message: string) => logs.push(message) },
    );
    await connection.onApplicationBootstrap();
    expect(logs).toEqual(['Worker connected to Redis']);
  });

  it('fails the bootstrap when redis answers something else', async () => {
    const connection = new RedisConnection(
      { ping: () => Promise.resolve('LOADING'), quit: () => Promise.resolve('OK') },
      { log: () => undefined },
    );
    await expect(connection.onApplicationBootstrap()).rejects.toThrow('unexpected PING reply');
  });

  it('closes the connection on shutdown', async () => {
    let quitCalls = 0;
    const connection = new RedisConnection(
      {
        ping: () => Promise.resolve('PONG'),
        quit: () => {
          quitCalls += 1;
          return Promise.resolve('OK');
        },
      },
      { log: () => undefined },
    );
    await connection.onModuleDestroy();
    expect(quitCalls).toBe(1);
  });
});
