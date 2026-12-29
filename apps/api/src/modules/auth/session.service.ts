import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { v7 as uuidv7 } from 'uuid';
import { ACCESS_TOKEN_SECONDS, signAccessToken } from '../../common/access-token.js';
import { ApiError } from '../../common/errors.js';
import { CONFIG, type Config } from '../../infra/config.js';
import type { Executor } from '../../infra/database.js';
import { AuditService } from '../audit/audit.service.js';
import { UsersService } from '../users/users.service.js';
import { SessionRepository } from './session.repository.js';

/** A sign-in ends after this long without use. */
export const SESSION_MS = 90 * 24 * 60 * 60 * 1000;
/** Two tabs refreshing at once is normal; a token coming back later is not. */
const REUSE_GRACE_MS = 10_000;

export interface Tokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('base64url');

@Injectable()
export class SessionService {
  constructor(
    @Inject(CONFIG) private readonly config: Config,
    private readonly repository: SessionRepository,
    private readonly users: UsersService,
    private readonly audit: AuditService,
  ) {}

  /**
   * A new sign-in. After a password check, pass the hash that was checked: if the password has
   * changed since, no session is made.
   */
  async start(userId: string, checkedPasswordHash?: string): Promise<Tokens> {
    await this.repository.removeExpired();
    return this.repository.transaction(async (tx) => {
      const user = await this.users.lock(userId, 'share', tx);
      const changed = checkedPasswordHash !== undefined && user?.passwordHash !== checkedPasswordHash;
      if (!user || user.suspendedAt || changed) throw new ApiError('invalid_credentials');
      return this.issue(userId, uuidv7(), tx);
    });
  }

  /** Whether the sign-in behind an access token has not been ended since. */
  async isLive(userId: string, familyId: string, executor?: Executor) {
    return Boolean(await this.repository.findLive(userId, familyId, executor));
  }

  endAll(userId: string, executor: Executor, keepFamilyId?: string) {
    return this.repository.revokeUser(userId, executor, keepFamilyId);
  }

  /** Swaps a refresh token for a new pair. */
  async refresh(refreshToken: string, ip: string): Promise<Tokens> {
    const tokenHash = hashToken(refreshToken);
    const known = await this.repository.findByHash(tokenHash);
    if (!known) throw new ApiError('unauthorized');
    // Returns nothing instead of throwing inside, so that a revocation is still saved.
    const tokens = await this.repository.transaction(async (tx) => {
      // The person first, then the session: the order a password change uses, so that it cannot
      // miss a token that is being issued right now.
      const user = await this.users.lock(known.userId, 'share', tx);
      const session = await this.repository.findForUpdate(tokenHash, tx);
      if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) return;

      if (session.rotatedAt && Date.now() - session.rotatedAt.getTime() > REUSE_GRACE_MS) {
        await this.repository.revokeFamily(session.familyId, tx);
        await this.audit.record(
          { action: 'refresh_reuse_detected', success: false, actorId: session.userId, ip },
          tx,
        );
        return;
      }

      if (!user || user.suspendedAt) return;
      if (!session.rotatedAt) await this.repository.markRotated(session.id, tx);
      return this.issue(session.userId, session.familyId, tx);
    });
    if (!tokens) throw new ApiError('unauthorized');
    return tokens;
  }

  async end(refreshToken: string, ip: string) {
    const session = await this.repository.findByHash(hashToken(refreshToken));
    if (!session || session.revokedAt) return;
    await this.repository.transaction(async (tx) => {
      // Refresh holds a shared lock on the person while it issues; this waits for it.
      await this.users.lock(session.userId, 'update', tx);
      await this.repository.revokeFamily(session.familyId, tx);
    });
    await this.audit.record({ action: 'signed_out', success: true, actorId: session.userId, ip });
  }

  private async issue(userId: string, familyId: string, executor?: Executor): Promise<Tokens> {
    const refreshToken = randomBytes(32).toString('base64url');
    await this.repository.add(
      {
        userId,
        familyId,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + SESSION_MS),
      },
      executor,
    );
    const accessToken = await signAccessToken(this.config.AUTH_SECRET, userId, familyId);
    return { accessToken, refreshToken, expiresIn: ACCESS_TOKEN_SECONDS };
  }
}
