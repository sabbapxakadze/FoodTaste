import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

declare module 'express' {
  interface Request {
    requestId?: string;
  }
}

const logger = new Logger('Http');

/** Gives every request an id and logs one line when it ends. */
export function requestContext(request: Request, response: Response, next: NextFunction) {
  // Always our own id: a value sent by the client is not trusted.
  const requestId = randomUUID();
  request.requestId = requestId;
  response.setHeader('X-Request-Id', requestId);
  response.setHeader('Cache-Control', 'no-store');

  const startedAt = Date.now();
  // The query string is left out: links in emails carry tokens there.
  const path = request.path;
  response.on('finish', () => {
    logger.log(
      `${request.method} ${path} ${response.statusCode} ${Date.now() - startedAt}ms ${requestId}`,
    );
  });
  next();
}
