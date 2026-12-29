import { HttpException, HttpStatus } from '@nestjs/common';
import type { ErrorCode, ErrorDetail } from '@foodtaste/contracts';

/** What the client is told. Fixed texts, so internal messages never leave the server. */
export const errorTypes: Record<ErrorCode, { status: number; message: string }> = {
  validation_failed: { status: HttpStatus.BAD_REQUEST, message: 'Some fields are not valid.' },
  bad_request: { status: HttpStatus.BAD_REQUEST, message: 'The request could not be read.' },
  unauthorized: { status: HttpStatus.UNAUTHORIZED, message: 'Sign in first.' },
  invalid_credentials: { status: HttpStatus.UNAUTHORIZED, message: 'Email or password is wrong.' },
  forbidden: { status: HttpStatus.FORBIDDEN, message: 'You are not allowed to do this.' },
  not_found: { status: HttpStatus.NOT_FOUND, message: 'Not found.' },
  conflict: { status: HttpStatus.CONFLICT, message: 'This conflicts with what already exists.' },
  payload_too_large: { status: HttpStatus.PAYLOAD_TOO_LARGE, message: 'The request is too large.' },
  too_many_requests: { status: HttpStatus.TOO_MANY_REQUESTS, message: 'Too many attempts. Try later.' },
  internal_error: { status: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Something went wrong.' },
};

/** Throw this from a service or controller. */
export class ApiError extends HttpException {
  constructor(
    readonly code: ErrorCode,
    readonly details?: ErrorDetail[],
  ) {
    super(errorTypes[code].message, errorTypes[code].status);
  }
}
