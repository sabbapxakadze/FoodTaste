import { Catch, HttpException, Logger, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { ErrorCode, ErrorResponse } from '@foodtaste/contracts';
import type { Request, Response } from 'express';
import { ApiError, errorTypes } from './errors.js';
import { safeError } from './safe-error.js';

/** Turns every error into the one response shape. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(error: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const requestId = request.requestId ?? '';

    const code = codeOf(error);
    if (code === 'internal_error') this.logger.error(`${requestId} ${safeError(error)}`);

    const body: ErrorResponse = { code, message: errorTypes[code].message, requestId };
    if (error instanceof ApiError && error.details) body.details = error.details;
    response.status(errorTypes[code].status).json(body);
  }
}

function codeOf(error: unknown): ErrorCode {
  if (error instanceof ApiError) return error.code;

  // Errors from Nest (HttpException) and from the body reader (`status`).
  const status =
    error instanceof HttpException
      ? error.getStatus()
      : (error as { status?: unknown } | null | undefined)?.status;
  if (typeof status !== 'number' || status >= 500 || status < 400) return 'internal_error';

  const match = (Object.keys(errorTypes) as ErrorCode[]).find(
    (code) => code !== 'validation_failed' && errorTypes[code].status === status,
  );
  return match ?? 'bad_request';
}
