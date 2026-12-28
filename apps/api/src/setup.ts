import type { INestApplication } from '@nestjs/common';

/** Settings shared by the real server and the tests. */
export function setupApp(app: INestApplication) {
  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();
}
