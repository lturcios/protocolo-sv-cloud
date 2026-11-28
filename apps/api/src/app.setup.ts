import type { INestApplication } from '@nestjs/common';

export const API_PREFIX = 'api/v1';

/** HTTP settings shared by main.ts and the e2e tests. */
export function configureApp<T extends INestApplication>(app: T): T {
  app.setGlobalPrefix(API_PREFIX);
  return app;
}
