import { createHash } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import { ApiError } from '../../common/errors.js';
import { AuditService } from '../audit/audit.service.js';

export const RANGE_FETCH = Symbol('RANGE_FETCH');
export type RangeFetch = typeof fetch;

/** OWASP minimum for Argon2id (the library's default variant). */
const HASHING = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

/** Used when the breach service cannot be reached. Compared in lowercase. */
const COMMON = new Set([
  'password123!', 'password1234!', 'p@ssw0rd1234', 'p@ssword1234', 'passw0rd123!',
  'qwerty123456!', 'qwertyuiop1!', 'welcome12345!', 'admin123456!', 'iloveyou1234!',
  'abcd1234567!', 'aa123456789!', 'georgia12345!', 'kutaisi12345!', 'tbilisi12345!',
]);

export type PasswordProblem = 'too_common' | 'breached' | 'contains_personal_text';

@Injectable()
export class PasswordService {
  private readonly logger = new Logger(PasswordService.name);

  private dummy?: Promise<string>;

  constructor(
    @Inject(RANGE_FETCH) private readonly fetchRange: RangeFetch,
    private readonly audit: AuditService,
  ) {}

  /** `check`, refusing a bad password under the name of the field it was typed in. */
  async require(password: string, personal: string[], field: string, ip: string) {
    const { problem, serviceAvailable } = await this.check(password, personal);
    if (!serviceAvailable) {
      await this.audit.record({ action: 'breach_check_unavailable', success: false, ip });
    }
    if (problem) throw new ApiError('validation_failed', [{ field, code: problem }]);
  }

  hash(password: string) {
    return hash(password.normalize('NFC'), HASHING);
  }

  /** Without a stored hash it still does the same work, so timing does not show who exists. */
  async matches(stored: string | null | undefined, password: string) {
    this.dummy ??= this.hash('no account has this password');
    const matched = await verify(stored ?? (await this.dummy), password.normalize('NFC'));
    return Boolean(stored) && matched;
  }

  async check(password: string, personal: string[]) {
    const lower = password.normalize('NFC').toLowerCase();
    let problem: PasswordProblem | undefined;
    let serviceAvailable = true;

    const words = ['foodtaste', ...personal.map((word) => word.toLowerCase())];
    if (words.some((word) => word.length >= 4 && lower.includes(word))) {
      problem = 'contains_personal_text';
    } else if (COMMON.has(lower)) {
      problem = 'too_common';
    } else {
      try {
        if (await this.isBreached(password.normalize('NFC'))) problem = 'breached';
      } catch {
        serviceAvailable = false;
        this.logger.warn('Breached password service unavailable; only the local list was used');
      }
    }
    return { problem, serviceAvailable };
  }

  /** Sends 5 characters of the SHA-1 hash; the password and full hash stay here. */
  private async isBreached(password: string) {
    const digest = createHash('sha1').update(password).digest('hex').toUpperCase();
    const response = await this.fetchRange(
      `https://api.pwnedpasswords.com/range/${digest.slice(0, 5)}`,
      { headers: { 'Add-Padding': 'true' }, signal: AbortSignal.timeout(3000) },
    );
    if (!response.ok) throw new Error('Breach service answered with an error');
    const suffix = digest.slice(5);
    // Padding lines have a count of 0.
    return (await response.text()).split('\n').some((line) => {
      const [found, count] = line.trim().split(':');
      return found === suffix && Number(count) > 0;
    });
  }
}
