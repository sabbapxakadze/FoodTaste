import { Body, Controller, HttpCode, HttpStatus, Inject, Ip, Post, Req, Res } from '@nestjs/common';
import {
  completeRegistrationRequestSchema,
  forgotPasswordRequestSchema,
  resetPasswordRequestSchema,
  type ForgotPasswordRequest,
  type ForgotPasswordResponse,
  type ResetPasswordRequest,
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
import { requireOwnOrigin } from './own-origin.js';
import { PasswordResetService } from './password-reset.service.js';
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from './refresh-cookie.js';
import { SESSION_MS, SessionService, type Tokens } from './session.service.js';

@Public()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly reset: PasswordResetService,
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

  @Post('password/forgot')
  @HttpCode(HttpStatus.ACCEPTED)
  async forgotPassword(
    @Body(new ZodPipe(forgotPasswordRequestSchema)) body: ForgotPasswordRequest,
    @Ip() ip: string,
  ): Promise<ForgotPasswordResponse> {
    await this.reset.request(body, ip);
    return { status: 'check_email' };
  }

  @Post('password/reset')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetPassword(
    @Body(new ZodPipe(resetPasswordRequestSchema)) body: ResetPasswordRequest,
    @Ip() ip: string,
  ) {
    await this.reset.reset(body, ip);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodPipe(loginRequestSchema)) body: LoginRequest,
    @Ip() ip: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<TokenResponse> {
    if (body.client === 'web') requireOwnOrigin(request, this.config);
    const { userId, passwordHash } = await this.auth.checkCredentials(body.email, body.password, ip);
    const tokens = await this.sessions.start(userId, passwordHash);
    return this.answer(tokens, body.client === 'web', response);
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
    if (fromCookie) requireOwnOrigin(request, this.config);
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
      requireOwnOrigin(request, this.config);
      clearRefreshCookie(response);
    }
    const token = body.refreshToken ?? readRefreshCookie(request);
    if (token) await this.sessions.end(token, ip);
  }

  /** A token that lives in a cookie is never also put where page scripts could read it. */
  private answer(tokens: Tokens, useCookie: boolean, response: Response): TokenResponse {
    if (!useCookie) return tokens;
    const { refreshToken, ...rest } = tokens;
    setRefreshCookie(response, refreshToken, SESSION_MS);
    return rest;
  }
}
