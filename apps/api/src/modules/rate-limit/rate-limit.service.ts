import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { RateLimitRepository } from './rate-limit.repository.js';

export interface Limit {
  name: string;
  max: number;
  windowSeconds: number;
}

const keyOf = (name: string, subject: string) =>
  `${name}:${createHash('sha256').update(subject).digest('base64url')}`;

@Injectable()
export class RateLimitService {
  constructor(private readonly repository: RateLimitRepository) {}

  /** `subject` is an address or an email. Only its hash is stored. */
  async allow(limit: Limit, subject: string): Promise<boolean> {
    const hits = await this.repository.hit(keyOf(limit.name, subject), limit.windowSeconds);
    return hits <= limit.max;
  }

  /** False while the subject has to wait after too many failures. */
  attempt(name: string, subject: string) {
    return this.repository.attempt(keyOf(name, subject), 5, 15 * 60);
  }

  /** After a success. */
  forget(name: string, subject: string) {
    return this.repository.remove(keyOf(name, subject));
  }
}
