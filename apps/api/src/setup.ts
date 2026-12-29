import type { NestApplicationOptions } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { ErrorFilter } from './common/error.filter.js';
import { requestContext } from './common/request-context.js';

/** Body reading is set up below, so that it has our own limit. */
export const appOptions = { bodyParser: false } satisfies NestApplicationOptions;

/** Settings shared by the real server and the tests. */
export function setupApp(app: NestExpressApplication) {
  // X-Forwarded-For is not believed: anyone can write it, and the web server passes it on.
  // Choosing what to trust is part of choosing the host (docs/security.md).
  app.set('trust proxy', false);
  app.use(requestContext);
  // The API only returns data, so it allows nothing to be loaded or framed.
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      },
    }),
  );
  // JSON only: plain HTML forms from other sites cannot post to the API.
  app.useBodyParser('json', { limit: '32kb' });
  app.useGlobalFilters(new ErrorFilter());
  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();
}
