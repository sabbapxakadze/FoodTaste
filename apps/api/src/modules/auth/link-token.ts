import { createHash } from 'node:crypto';
import { ApiError } from '../../common/errors.js';

/** Only the hash of a link's token is stored. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('base64url');

export const invalidLink = () =>
  new ApiError('validation_failed', [{ field: 'token', code: 'invalid_or_expired' }]);
