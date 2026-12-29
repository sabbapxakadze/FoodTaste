import { createHash, createHmac, randomBytes } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { GoogleCompleteRequest } from '@foodtaste/contracts';
import { jwtVerify, SignJWT, type JWTPayload } from 'jose';
import { z } from 'zod';
import { ApiError } from '../../common/errors.js';
import { safeError } from '../../common/safe-error.js';
import { CONFIG, type Config } from '../../infra/config.js';
import { Mailer } from '../../infra/mailer.js';
import { AuditService } from '../audit/audit.service.js';
import { UsersService } from '../users/users.service.js';
import { googleLinkedMail, type Locale } from './auth.emails.js';
import { AuthRepository } from './auth.repository.js';
import { GOOGLE_AUTHORIZE_URL, GoogleClient } from './google.client.js';
import { IpLimitService } from './ip-limit.service.js';
import { hashToken, invalidLink } from './link-token.js';
import { sendQuietly } from './send-quietly.js';
import { SessionService, type Tokens } from './session.service.js';

export const FLOW_SECONDS = 10 * 60;
export const SIGNUP_SECONDS = 15 * 60;

const LIMITS = {
  startPerIp: { name: 'google-start-ip', max: 30, windowSeconds: 15 * 60 },
  callbackPerIp: { name: 'google-callback-ip', max: 30, windowSeconds: 15 * 60 },
  completePerIp: { name: 'google-complete-ip', max: 20, windowSeconds: 60 * 60 },
};

const locale = z.enum(['ka', 'en']);
const flowSchema = z.object({ state: z.string(), nonce: z.string(), verifier: z.string(), locale });
const signupSchema = z.object({ sub: z.string(), email: z.string(), locale });

export interface CallbackQuery {
  code?: string;
  state?: string;
}

export type CallbackResult =
  | { kind: 'signed_in'; locale: Locale; tokens: Tokens }
  | { kind: 'register'; locale: Locale; token: string }
  | { kind: 'failed'; locale: Locale; error?: 'google_email' };

const random = () => randomBytes(32).toString('base64url');

@Injectable()
export class GoogleService {
  private readonly logger = new Logger(GoogleService.name);

  constructor(
    @Inject(CONFIG) private readonly config: Config,
    private readonly google: GoogleClient,
    private readonly repository: AuthRepository,
    private readonly sessions: SessionService,
    private readonly users: UsersService,
    private readonly audit: AuditService,
    private readonly ipLimits: IpLimitService,
    private readonly mailer: Mailer,
  ) {}

  get enabled() {
    return Boolean(this.config.GOOGLE_CLIENT_ID && this.config.GOOGLE_CLIENT_SECRET);
  }

  requireEnabled() {
    if (!this.enabled) throw new ApiError('not_found');
  }

  private get redirectUri() {
    return `${this.config.WEB_URL}/api/v1/auth/google/callback`;
  }

  /** Where to send the browser, and what it must bring back in a cookie. */
  async start(chosen: Locale, ip: string) {
    await this.ipLimits.require(LIMITS.startPerIp, ip);
    const flow = { state: random(), nonce: random(), verifier: random(), locale: chosen };

    const url = new URL(GOOGLE_AUTHORIZE_URL);
    url.search = new URLSearchParams({
      response_type: 'code',
      client_id: this.config.GOOGLE_CLIENT_ID!,
      redirect_uri: this.redirectUri,
      scope: 'openid email',
      state: flow.state,
      nonce: flow.nonce,
      code_challenge: createHash('sha256').update(flow.verifier).digest('base64url'),
      code_challenge_method: 'S256',
      prompt: 'select_account',
    }).toString();

    return { url: url.toString(), cookie: await this.sign('google-flow', flow, FLOW_SECONDS) };
  }

  /** Never throws: every failure looks the same to the person. */
  async callback(query: CallbackQuery, cookie: string | undefined, ip: string): Promise<CallbackResult> {
    let chosen: Locale = 'ka';
    let actorId: string | undefined;
    const failed = async (reason: string): Promise<CallbackResult> => {
      await this.audit.record({ action: 'sign_in_failed', success: false, reason, actorId, ip });
      return { kind: 'failed', locale: chosen };
    };

    try {
      const flow = cookie ? await this.read('google-flow', flowSchema, cookie).catch(() => undefined) : undefined;
      chosen = flow?.locale ?? chosen;
      await this.ipLimits.require(LIMITS.callbackPerIp, ip);
      if (!flow || query.state !== flow.state) return await failed('google_state');
      // No code means the person cancelled, or Google refused.
      if (!query.code) return await failed('google_no_code');

      const { googleId, email, runsMailbox } = await this.google.identify(
        query.code,
        flow.verifier,
        flow.nonce,
        this.redirectUri,
      );

      const identity = await this.repository.findIdentity('google', googleId);
      const user = identity
        ? await this.users.findById(identity.userId)
        : await this.users.findByEmail(email);

      // A first sign-in trusts the address, so it must be one Google runs.
      if (!identity && !runsMailbox) {
        actorId = user?.id;
        await failed('google_email_not_authoritative');
        return { kind: 'failed', locale: chosen, error: 'google_email' };
      }

      if (!user) {
        const token = await this.signupToken(googleId, email, chosen);
        return { kind: 'register', locale: chosen, token };
      }

      actorId = user.id;
      // Linking is safe only when the account's address was proven too.
      if (user.suspendedAt || !user.emailVerifiedAt) return await failed('account_not_allowed');
      if (!identity) await this.link(user, googleId, ip);

      const tokens = await this.sessions.start(user.id);
      await this.audit.record({ action: 'signed_in', success: true, reason: 'google', actorId, ip });
      return { kind: 'signed_in', locale: chosen, tokens };
    } catch (error) {
      // Recorded already.
      if (error instanceof ApiError && error.code === 'too_many_requests') {
        return { kind: 'failed', locale: chosen };
      }
      this.logger.warn(safeError(error));
      return failed('google_error');
    }
  }

  /** Creates the account of someone who proved their address to Google a moment ago. */
  async complete(
    input: GoogleCompleteRequest,
    browserHash: string | undefined,
    ip: string,
  ): Promise<Tokens> {
    await this.ipLimits.require(LIMITS.completePerIp, ip);
    const failed = (reason: string) =>
      this.audit.record({ action: 'registration_failed', success: false, reason, ip });

    let userId: string;
    try {
      if (browserHash !== hashToken(input.token)) throw invalidLink();
      const signup = await this.read('google-signup', signupSchema, input.token).catch(() => {
        throw invalidLink();
      });
      // One transaction: if the username is taken, the token stays usable.
      userId = await this.repository.transaction(async (tx) => {
        const used = await this.repository.useToken(hashToken(input.token), 'google_signup', tx);
        if (!used) throw invalidLink();
        const user = await this.users.create(
          {
            email: signup.email,
            emailVerifiedAt: new Date(),
            username: input.username,
            displayName: input.displayName,
            locale: signup.locale,
            ageConfirmedAt: new Date(),
          },
          tx,
        );
        const identity = { userId: user.id, provider: 'google' as const, providerUserId: signup.sub };
        if (!(await this.repository.addIdentity(identity, tx))) throw invalidLink();
        // A sign-up by email that was started but not finished is void now.
        await this.repository.removeTokens(signup.email, tx, 'verify_email');
        const event = { success: true, reason: 'google', actorId: user.id, ip };
        await this.audit.record({ action: 'registration_completed', ...event }, tx);
        await this.audit.record({ action: 'provider_linked', ...event }, tx);
        return user.id;
      });
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      // The address got an account in the meantime.
      const answer = error.details?.[0]?.field === 'email' ? invalidLink() : error;
      await failed(answer.details?.[0]?.code ?? answer.code);
      throw answer;
    }
    return this.sessions.start(userId);
  }

  private async link(user: { id: string; email: string; locale: Locale }, googleId: string, ip: string) {
    const linked = await this.repository.transaction(async (tx) => {
      const identity = { userId: user.id, provider: 'google' as const, providerUserId: googleId };
      if (!(await this.repository.addIdentity(identity, tx))) return false;
      await this.audit.record(
        { action: 'provider_linked', success: true, reason: 'google', actorId: user.id, ip },
        tx,
      );
      return true;
    });
    if (!linked) return;
    const link = `${this.config.WEB_URL}/${user.locale}/forgot-password`;
    sendQuietly(this.mailer, { to: user.email, ...googleLinkedMail[user.locale](link) });
  }

  /** Signed, and also stored as a hash, so that it works once. */
  private async signupToken(googleId: string, email: string, chosen: Locale) {
    const token = await this.sign('google-signup', { sub: googleId, email, locale: chosen }, SIGNUP_SECONDS);
    await this.repository.replaceToken({
      purpose: 'google_signup',
      email,
      locale: chosen,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + SIGNUP_SECONDS * 1000),
    });
    return token;
  }

  /** A key of its own for each use, so none of these can pass as an access token or as each other. */
  private key(use: string) {
    return createHmac('sha256', this.config.AUTH_SECRET).update(use).digest();
  }

  private sign(use: string, payload: JWTPayload, seconds: number) {
    return new SignJWT(payload)
      .setProtectedHeader({ alg: 'HS256' })
      .setAudience(use)
      .setIssuedAt()
      .setJti(random())
      .setExpirationTime(`${seconds}s`)
      .sign(this.key(use));
  }

  private async read<T extends z.ZodType>(use: string, schema: T, token: string): Promise<z.output<T>> {
    const { payload } = await jwtVerify(token, this.key(use), {
      algorithms: ['HS256'],
      audience: use,
      requiredClaims: ['exp'],
    });
    return schema.parse(payload);
  }
}
