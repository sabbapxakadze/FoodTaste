import { Inject, Injectable } from '@nestjs/common';
import type { ChangePasswordRequest, DeleteAccountRequest } from '@foodtaste/contracts';
import type { SignedIn } from '../../common/auth.js';
import { ApiError } from '../../common/errors.js';
import { CONFIG, type Config } from '../../infra/config.js';
import { Mailer } from '../../infra/mailer.js';
import { AuditService, type AuditAction } from '../audit/audit.service.js';
import { LogsService } from '../logs/logs.service.js';
import { RateLimitService } from '../rate-limit/rate-limit.service.js';
import { UsersService } from '../users/users.service.js';
import { passwordChangedMail } from './auth.emails.js';
import { AuthRepository } from './auth.repository.js';
import { IpLimitService } from './ip-limit.service.js';
import { PasswordService } from './password.service.js';
import { sendQuietly } from './send-quietly.js';
import { SessionService } from './session.service.js';

const LIMITS = {
  confirmPerIp: { name: 'confirm-ip', max: 30, windowSeconds: 15 * 60 },
};
/** How long a sign-in counts as proof of identity, for people who have no password. */
const FRESH_SIGN_IN_MS = 10 * 60 * 1000;

/** A session family id is a version 7 UUID made at sign-in, so it starts with that moment. */
const signedInAt = (familyId: string) => parseInt(familyId.replaceAll('-', '').slice(0, 12), 16);

/** Changes that a stolen access token must not be enough for. */
@Injectable()
export class AccountService {
  constructor(
    @Inject(CONFIG) private readonly config: Config,
    private readonly repository: AuthRepository,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
    private readonly users: UsersService,
    private readonly logs: LogsService,
    private readonly audit: AuditService,
    private readonly limits: RateLimitService,
    private readonly ipLimits: IpLimitService,
    private readonly mailer: Mailer,
  ) {}

  async changePassword(signedIn: SignedIn, input: ChangePasswordRequest, ip: string) {
    const user = await this.requireLive(signedIn, 'password_change_failed', ip);
    // Someone who only uses Google sets a first password through "forgot password".
    await this.confirmPassword(user, input.currentPassword, 'password_change_failed', ip);
    const personal = [user.email.split('@')[0]!, user.username];
    await this.passwords.require(input.newPassword, personal, 'newPassword', ip);
    const passwordHash = await this.passwords.hash(input.newPassword);

    await this.repository.transaction(async (tx) => {
      // A reset link asked for earlier must not undo this.
      await this.repository.removeTokens(user.email, tx, 'reset_password');
      const replaced = await this.users.replacePassword(user.id, passwordHash, user.passwordHash!, tx);
      // Checked again now that the person is locked: a reset may have ended this sign-in.
      if (!replaced || !(await this.sessions.isLive(user.id, signedIn.sessionId, tx))) {
        throw new ApiError('unauthorized');
      }
      await this.sessions.endAll(user.id, tx, signedIn.sessionId);
      await this.audit.record({ action: 'password_changed', success: true, actorId: user.id, ip }, tx);
    });

    const link = `${this.config.WEB_URL}/${user.locale}/forgot-password`;
    sendQuietly(this.mailer, { to: user.email, ...passwordChangedMail[user.locale](link) });
  }

  async deleteAccount(signedIn: SignedIn, input: DeleteAccountRequest, ip: string) {
    const user = await this.requireLive(signedIn, 'account_delete_failed', ip);
    const failed = (reason: string) =>
      this.audit.record({ action: 'account_delete_failed', success: false, reason, actorId: user.id, ip });

    if (user.passwordHash) {
      if (input.password === undefined) {
        await failed('password_missing');
        throw new ApiError('validation_failed', [{ field: 'password', code: 'required' }]);
      }
      await this.confirmPassword(user, input.password, 'account_delete_failed', ip);
    } else if (Date.now() - signedInAt(signedIn.sessionId) >= FRESH_SIGN_IN_MS) {
      await failed('sign_in_too_old');
      throw new ApiError('forbidden', [{ field: 'session', code: 'sign_in_again' }]);
    }

    const photoFiles = await this.repository.transaction(async (tx) => {
      // Recorded first: deleting the person then removes their id from this and older rows.
      await this.audit.record({ action: 'account_deleted', success: true, actorId: user.id, ip }, tx);
      // Links made before the account existed have only the address, so no cascade reaches them.
      await this.repository.removeTokens(user.email, tx);
      await this.users.lock(user.id, 'update', tx);
      if (!(await this.sessions.isLive(user.id, signedIn.sessionId, tx))) {
        throw new ApiError('unauthorized');
      }
      // The database would remove the logs by itself, but the scores have to be counted again.
      const files = await this.logs.removeAllOf(user.id, tx);
      await this.users.remove(user.id, tx);
      return files;
    });
    // Only now: a file cannot be brought back if the transaction fails.
    await this.logs.removeFiles(photoFiles);
  }

  /** An access token stays valid for minutes after signing out; these changes do not accept that. */
  private async requireLive({ userId, sessionId }: SignedIn, action: AuditAction, ip: string) {
    await this.ipLimits.require(LIMITS.confirmPerIp, ip);
    const user = await this.users.findById(userId);
    if (!user || user.suspendedAt || !(await this.sessions.isLive(userId, sessionId))) {
      await this.audit.record({ action, success: false, reason: 'session_ended', actorId: user?.id, ip });
      throw new ApiError('unauthorized');
    }
    return user;
  }

  /** The same growing wait as sign-in, counted per person. */
  private async confirmPassword(
    user: { id: string; passwordHash: string | null },
    password: string,
    action: AuditAction,
    ip: string,
  ) {
    if (!(await this.limits.attempt('confirm-password', user.id))) {
      await this.audit.record({
        action: 'rate_limited',
        success: false,
        reason: 'confirm-password',
        actorId: user.id,
        ip,
      });
      throw new ApiError('too_many_requests');
    }
    if (!(await this.passwords.matches(user.passwordHash, password))) {
      await this.audit.record({ action, success: false, reason: 'wrong_password', actorId: user.id, ip });
      throw new ApiError('invalid_credentials');
    }
    await this.limits.forget('confirm-password', user.id);
  }
}
