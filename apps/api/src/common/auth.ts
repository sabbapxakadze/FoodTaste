import {
  createParamDecorator,
  Inject,
  Injectable,
  SetMetadata,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { CONFIG, type Config } from '../infra/config.js';
import { verifyAccessToken } from './access-token.js';
import { ApiError } from './errors.js';

export interface SignedIn {
  userId: string;
  sessionId: string;
}

declare module 'express' {
  interface Request {
    signedIn?: SignedIn;
  }
}

const PUBLIC = 'public';

/** Every route needs sign-in unless it says this. */
export const Public = () => SetMetadata(PUBLIC, true);

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<Request>().signedIn,
);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async canActivate(context: ExecutionContext) {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, targets)) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) throw new ApiError('unauthorized');
    try {
      request.signedIn = await verifyAccessToken(this.config.AUTH_SECRET, token);
    } catch {
      throw new ApiError('unauthorized');
    }
    return true;
  }
}
