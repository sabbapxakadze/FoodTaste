import { randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { ForgotPasswordRequest, ResetPasswordRequest } from '@foodtaste/contracts';
import { ApiError } from '../../common/errors.js';
import { CONFIG, type Config } from '../../infra/config.js';
import { Mailer } from '../../infra/mailer.js';
import { AuditService } from '../audit/audit.service.js';
import { RateLimitService } from '../rate-limit/rate-limit.service.js';
import { UsersService } from '../users/users.service.js';
import { passwordChangedMail, resetPasswordMail } from './auth.emails.js';
import { AuthRepository } from './auth.repository.js';
import { IpLimitService } from './ip-limit.service.js';
import { hashToken, invalidLink } from './link-token.js';
import { PasswordService } from './password.service.js';
import { sendQuietly } from './send-quietly.js';
import { SessionService } from './session.service.js';

const HOUR = 60 * 60;
const LIMITS = {
  requestPerIp: { name: 'forgot-ip', max: 10, windowSeconds: HOUR },
  mailPerEmail: { name: 'forgot-email', max: 3, windowSeconds: HOUR },
  resetPerIp: { name: 'reset-ip', max: 20, windowSeconds: HOUR },
};
const LINK_LIFETIME_MS = 30 * 60 * 1000;

@Injectable()
export class PasswordResetService {
  constructor(
    @Inject(CONFIG) private readonly config: Config,
    private readonly repository: AuthRepository,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
    private readonly users: UsersService,
    private readonly audit: AuditService,
    private readonly limits: RateLimitService,
    private readonly ipLimits: IpLimitService,
    private readonly mailer: Mailer,
  ) {}

  /** Behaves the same towards the caller whether or not the address has an account. */
  async request({ email, locale }: ForgotPasswordRequest, ip: string) {
    await this.ipLimits.require(LIMITS.requestPerIp, ip);
    const event = { action: 'password_reset_requested' as const, ip };

    if (!(await this.limits.allow(LIMITS.mailPerEmail, email))) {
      await this.audit.record({ ...event, success: false, reason: 'too_many_for_email' });
      return;
    }

    const user = await this.users.findByEmail(email);
    if (!user) {
      await this.audit.record({ ...event, success: false, reason: 'unknown_email' });
      return;
    }

    const token = randomBytes(32).toString('base64url');
    await this.repository.replaceToken({
      purpose: 'reset_password',
      userId: user.id,
      email,
      locale,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + LINK_LIFETIME_MS),
    });
    const link = `${this.config.WEB_URL}/${locale}/reset-password#token=${token}`;
    sendQuietly(this.mailer, { to: email, ...resetPasswordMail[locale](link) });
    await this.audit.record({ ...event, success: true, actorId: user.id });
  }

  async reset({ token, password }: ResetPasswordRequest, ip: string) {
    await this.ipLimits.require(LIMITS.resetPerIp, ip);
    const failed = (reason: string, actorId?: string) =>
      this.audit.record({ action: 'password_reset_failed', success: false, reason, actorId, ip });

    const tokenHash = hashToken(token);
    const pending = await this.repository.findToken(tokenHash, 'reset_password');
    const user = pending?.userId ? await this.users.findById(pending.userId) : undefined;
    if (!user) {
      await failed('invalid_link');
      throw invalidLink();
    }

    // Before the link is used, so that a refused password leaves it working.
    try {
      await this.passwords.require(password, [user.email.split('@')[0]!, user.username], 'password', ip);
    } catch (error) {
      if (error instanceof ApiError) await failed(error.details![0]!.code, user.id);
      throw error;
    }
    const passwordHash = await this.passwords.hash(password);

    await this.repository.transaction(async (tx) => {
      if (!(await this.repository.useToken(tokenHash, 'reset_password', tx))) throw invalidLink();
      // The password first: it locks the person, so no sign-in can slip in before the next line.
      await this.users.setPassword(user.id, passwordHash, tx);
      await this.sessions.endAll(user.id, tx);
      await this.audit.record({ action: 'password_reset', success: true, actorId: user.id, ip }, tx);
    });

    await this.limits.forget('login-email', user.email);
    await this.limits.forget('confirm-password', user.id);
    const link = `${this.config.WEB_URL}/${user.locale}/forgot-password`;
    sendQuietly(this.mailer, { to: user.email, ...passwordChangedMail[user.locale](link) });
  }
}
