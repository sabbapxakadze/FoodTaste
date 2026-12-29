import { Body, Controller, HttpCode, HttpStatus, Inject, Ip, Post, Req, Res } from '@nestjs/common';
import {
  completeRegistrationRequestSchema,
  loginRequestSchema,
  sessionRequestSchema,
  registerRequestSchema,
  type CompleteRegistrationRequest,
  type CompleteRegistrationResponse,
  type LoginRequest,
  type SessionRequest,
  type TokenResponse,
  type RegisterRequest,
  type RegisterResponse,
} from '@foodtaste/contracts';
import type { Request, Response } from 'express';
import { Public } from '../../common/auth.js';
import { ApiError } from '../../common/errors.js';
import { CONFIG, type Config } from '../../infra/config.js';
import { ZodPipe } from '../../common/zod.pipe.js';
import { AuthService } from './auth.service.js';
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from './refresh-cookie.js';
import { SESSION_MS, SessionService, type Tokens } from './session.service.js';

@Public()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  async register(
    @Body(new ZodPipe(registerRequestSchema)) body: RegisterRequest,
    @Ip() ip: string,
  ): Promise<RegisterResponse> {
    await this.auth.requestRegistration(body, ip);
    return { status: 'check_email' };
  }

  @Post('register/complete')
  async complete(
    @Body(new ZodPipe(completeRegistrationRequestSchema)) body: CompleteRegistrationRequest,
    @Ip() ip: string,
  ): Promise<CompleteRegistrationResponse> {
    await this.auth.completeRegistration(body, ip);
    return { status: 'created' };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodPipe(loginRequestSchema)) body: LoginRequest,
    @Ip() ip: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<TokenResponse> {
    if (body.client === 'web') this.requireOwnOrigin(request);
    const userId = await this.auth.checkCredentials(body.email, body.password, ip);
    return this.answer(await this.sessions.start(userId), body.client === 'web', response);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Body(new ZodPipe(sessionRequestSchema)) body: SessionRequest,
    @Ip() ip: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<TokenResponse> {
    const fromCookie = body.refreshToken === undefined;
    if (fromCookie) this.requireOwnOrigin(request);
    const token = body.refreshToken ?? readRefreshCookie(request);
    if (!token) throw new ApiError('unauthorized');
    return this.answer(await this.sessions.refresh(token, ip), fromCookie, response);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Body(new ZodPipe(sessionRequestSchema)) body: SessionRequest,
    @Ip() ip: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (body.refreshToken === undefined) {
      this.requireOwnOrigin(request);
      clearRefreshCookie(response);
    }
    const token = body.refreshToken ?? readRefreshCookie(request);
    if (token) await this.sessions.end(token, ip);
  }

  /** Cookie requests must come from our own pages, not from another site in the same browser. */
  private requireOwnOrigin(request: Request) {
    if (request.headers.origin !== new URL(this.config.WEB_URL).origin) {
      throw new ApiError('forbidden');
    }
  }

  /** A token that lives in a cookie is never also put where page scripts could read it. */
  private answer(tokens: Tokens, useCookie: boolean, response: Response): TokenResponse {
    if (!useCookie) return tokens;
    const { refreshToken, ...rest } = tokens;
    setRefreshCookie(response, refreshToken, SESSION_MS);
    return rest;
  }
}
