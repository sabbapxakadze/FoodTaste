import { Body, Controller, Get, Inject, Ip, Post, Query, Req, Res } from '@nestjs/common';
import {
  googleCompleteRequestSchema,
  type GoogleCompleteRequest,
  type ProvidersResponse,
  type TokenResponse,
} from '@foodtaste/contracts';
import type { CookieOptions, Request, Response } from 'express';
import { z } from 'zod';
import { Public } from '../../common/auth.js';
import { ZodPipe } from '../../common/zod.pipe.js';
import { CONFIG, type Config } from '../../infra/config.js';
import { FLOW_SECONDS, GoogleService, SIGNUP_SECONDS } from './google.service.js';
import { hashToken } from './link-token.js';
import { requireOwnOrigin } from './own-origin.js';
import { readCookie, setRefreshCookie } from './refresh-cookie.js';
import { SESSION_MS } from './session.service.js';

const FLOW_COOKIE = 'ft_google';
// Lax, so that it comes back with the navigation from Google.
const FLOW_OPTIONS: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax',
  path: '/api/v1/auth/google',
};

// Ties the sign-up token to this browser, so nobody can hand theirs to someone else.
const SIGNUP_COOKIE = 'ft_google_signup';

const startQuery = z.object({ locale: z.enum(['ka', 'en']) });
// Not strict: Google adds parameters of its own. A repeated parameter counts as missing.
const callbackQuery = z.object({
  code: z.string().max(2000).optional().catch(undefined),
  state: z.string().max(200).optional().catch(undefined),
});

@Public()
@Controller('auth')
export class GoogleController {
  constructor(
    private readonly google: GoogleService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  @Get('providers')
  providers(): ProvidersResponse {
    return { google: this.google.enabled };
  }

  @Get('google/start')
  async start(@Query() query: unknown, @Ip() ip: string, @Res() response: Response) {
    this.google.requireEnabled();
    const { locale } = new ZodPipe(startQuery).transform(query);
    try {
      const { url, cookie } = await this.google.start(locale, ip);
      response.cookie(FLOW_COOKIE, cookie, { ...FLOW_OPTIONS, maxAge: FLOW_SECONDS * 1000 });
      response.redirect(302, url);
    } catch {
      // The browser is on this address itself, so it is sent to a page instead of shown JSON.
      response.redirect(302, `${this.config.WEB_URL}/${locale}/login?error=google`);
    }
  }

  @Get('google/callback')
  async callback(
    @Query() query: unknown,
    @Ip() ip: string,
    @Req() request: Request,
    @Res() response: Response,
  ) {
    this.google.requireEnabled();
    const result = await this.google.callback(
      callbackQuery.parse(query),
      readCookie(request, FLOW_COOKIE),
      ip,
    );
    response.clearCookie(FLOW_COOKIE, FLOW_OPTIONS);

    const base = `${this.config.WEB_URL}/${result.locale}`;
    if (result.kind === 'signed_in') {
      setRefreshCookie(response, result.tokens.refreshToken, SESSION_MS);
      response.redirect(302, `${base}/account`);
    } else if (result.kind === 'register') {
      const maxAge = SIGNUP_SECONDS * 1000;
      response.cookie(SIGNUP_COOKIE, hashToken(result.token), { ...FLOW_OPTIONS, maxAge });
      // After `#`, so the token is never sent to a server or written to its access log.
      response.redirect(302, `${base}/register/google#token=${result.token}`);
    } else {
      response.redirect(302, `${base}/login?error=${result.error ?? 'google'}`);
    }
  }

  @Post('google/complete')
  async complete(
    @Body(new ZodPipe(googleCompleteRequestSchema)) body: GoogleCompleteRequest,
    @Ip() ip: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<TokenResponse> {
    this.google.requireEnabled();
    requireOwnOrigin(request, this.config);
    const { refreshToken, ...rest } = await this.google.complete(body, readCookie(request, SIGNUP_COOKIE), ip);
    response.clearCookie(SIGNUP_COOKIE, FLOW_OPTIONS);
    setRefreshCookie(response, refreshToken, SESSION_MS);
    return rest;
  }
}
