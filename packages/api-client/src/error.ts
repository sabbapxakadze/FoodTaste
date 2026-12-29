import type { ErrorCode, ErrorDetail } from '@foodtaste/contracts';

/** `network_error` means no answer came; the other codes are the API's own. */
export type ApiErrorCode = ErrorCode | 'network_error';

/** What every method of the client throws. */
export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    /** 0 when there was no answer. */
    readonly status: number,
    /** Which fields were refused and why. Empty for most errors. */
    readonly details: ErrorDetail[] = [],
    readonly requestId?: string,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}
