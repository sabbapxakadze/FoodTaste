import type { Request } from 'express';
import { ApiError } from '../../common/errors.js';
import type { Config } from '../../infra/config.js';

/** Cookie requests must come from our own pages, not from another site in the same browser. */
export function requireOwnOrigin(request: Request, config: Pick<Config, 'WEB_URL'>) {
  if (request.headers.origin !== new URL(config.WEB_URL).origin) throw new ApiError('forbidden');
}
