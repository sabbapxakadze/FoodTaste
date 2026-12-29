import { createApiClient } from '@foodtaste/api-client';

export { ApiError, type ApiErrorCode } from '@foodtaste/api-client';

/** One client for the whole app: it holds the access token, in memory only. */
export const api = createApiClient();
