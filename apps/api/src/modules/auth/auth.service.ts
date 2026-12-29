import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { CompleteRegistrationRequest, RegisterRequest } from '@foodtaste/contracts';
import { ApiError } from '../../common/errors.js';
import { CONFIG, type Config } from '../../infra/config.js';
import { Mailer } from '../../infra/mailer.js';
import { AuditService } from '../audit/audit.service.js';
import { RateLimitService } from '../rate-limit/rate-limit.service.js';
import { UsersService } from '../users/users.service.js';
import { alreadyRegisteredMail, registrationMail } from './auth.emails.js';
import { AuthRepository } from './auth.repository.js';
import { PasswordService } from './password.service.js';

const HOUR = 60 * 60;
const LIMITS = {
  requestPerIp: { name: 'register-ip', max: 10, windowSeconds: HOUR },
  mailPerEmail: { name: 'register-email', max: 3, windowSeconds: HOUR },
  completePerIp: { name: 'register-complete-ip', max: 20, windowSeconds: HOUR },
  loginPerIp: { name: 'login-ip', max: 30, windowSeconds: 15 * 60 },
};
const LINK_LIFETIME_MS = 24 * HOUR * 1000;

const hashToken = (token: string) => createHash('sha256').update(token).digest('base64url');
const invalidLink = () =>
  new ApiError('validation_failed', [{ field: 'token', code: 'invalid_or_expired' }]);

@Injectable()
export class AuthService {
  constructor(
    @Inject(CONFIG) private readonly config: Config,
    private readonly repository: AuthRepository,
    private readonly passwords: PasswordService,
    private readonly users: UsersService,
    private readonly audit: AuditService,
    private readonly limits: RateLimitService,
    private readonly mailer: Mailer,
  ) {}

  /** Behaves the same towards the caller whether or not the address has an account. */
  async requestRegistration({ email, locale }: RegisterRequest, ip: string) {
    await this.audit.removeOldIps();
    await this.limitByIp(LIMITS.requestPerIp, ip);
    const event = { action: 'registration_requested' as const, ip };

    if (!(await this.limits.allow(LIMITS.mailPerEmail, email))) {
      await this.audit.record({ ...event, success: false, reason: 'too_many_for_email' });
      return;
    }

    const user = await this.users.findByEmail(email);
    if (user) {
      const link = `${this.config.WEB_URL}/${locale}/login`;
      await this.mailer.send({ to: email, ...alreadyRegisteredMail[locale](link) });
      await this.audit.record({ ...event, success: false, reason: 'already_registered', actorId: user.id });
      return;
    }

    const token = randomBytes(32).toString('base64url');
    await this.repository.replaceRegistrationToken({
      email,
      locale,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + LINK_LIFETIME_MS),
    });
    // After `#`, so the token is never sent to a server or written to its access log.
    const link = `${this.config.WEB_URL}/${locale}/register/complete#token=${token}`;
    await this.mailer.send({ to: email, ...registrationMail[locale](link) });
    await this.audit.record({ ...event, success: true });
  }

  async completeRegistration(input: CompleteRegistrationRequest, ip: string) {
    await this.limitByIp(LIMITS.completePerIp, ip);
    const failed = (reason: string) =>
      this.audit.record({ action: 'registration_failed', success: false, reason, ip });

    const tokenHash = hashToken(input.token);
    const pending = await this.repository.findRegistrationToken(tokenHash);
    if (!pending?.email) {
      await failed('invalid_link');
      throw invalidLink();
    }

    const { problem, serviceAvailable } = await this.passwords.check(input.password, [
      pending.email.split('@')[0]!,
      input.username,
    ]);
    if (!serviceAvailable) {
      await this.audit.record({ action: 'breach_check_unavailable', success: false, ip });
    }
    if (problem) {
      await failed(problem);
      throw new ApiError('validation_failed', [{ field: 'password', code: problem }]);
    }
    const passwordHash = await this.passwords.hash(input.password);

    try {
      // One transaction: if the username is taken, the link stays usable.
      await this.repository.transaction(async (tx) => {
        const token = await this.repository.useRegistrationToken(tokenHash, tx);
        if (!token?.email) throw invalidLink();
        const user = await this.users.create(
          {
            email: token.email,
            emailVerifiedAt: new Date(),
            username: input.username,
            displayName: input.displayName,
            passwordHash,
            locale: token.locale ?? 'ka',
            ageConfirmedAt: new Date(),
          },
          tx,
        );
        await this.audit.record(
          { action: 'registration_completed', success: true, actorId: user.id, ip },
          tx,
        );
      });
    } catch (error) {
      if (error instanceof ApiError) await failed(error.details?.[0]?.code ?? error.code);
      throw error;
    }
  }

  /** Returns the person's id. Every reason for refusal looks the same from outside. */
  async checkCredentials(email: string, password: string, ip: string): Promise<string> {
    await this.limitByIp(LIMITS.loginPerIp, ip);
    // Counted per email whether or not it has an account.
    if (!(await this.limits.attempt('login-email', email))) {
      await this.audit.record({ action: 'rate_limited', success: false, reason: 'login-email', ip });
      throw new ApiError('too_many_requests');
    }

    const user = await this.users.findByEmail(email);
    const matched = await this.passwords.matches(user?.passwordHash, password);
    if (!user || !matched || !user.emailVerifiedAt || user.suspendedAt) {
      await this.audit.record({
        action: 'sign_in_failed',
        success: false,
        reason: !user ? 'unknown_email' : !matched ? 'wrong_password' : 'account_not_allowed',
        actorId: user?.id,
        ip,
      });
      throw new ApiError('invalid_credentials');
    }

    await this.limits.forget('login-email', email);
    await this.audit.record({ action: 'signed_in', success: true, actorId: user.id, ip });
    return user.id;
  }

  private async limitByIp(limit: (typeof LIMITS)[keyof typeof LIMITS], ip: string) {
    if (await this.limits.allow(limit, ip)) return;
    await this.audit.record({ action: 'rate_limited', success: false, reason: limit.name, ip });
    throw new ApiError('too_many_requests');
  }
}
