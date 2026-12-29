import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { RateLimitRepository } from './rate-limit.repository.js';

export interface Limit {
  name: string;
  max: number;
  windowSeconds: number;
}

@Injectable()
export class RateLimitService {
  constructor(private readonly repository: RateLimitRepository) {}

  /** `subject` is an address or an email. Only its hash is stored. */
  async allow(limit: Limit, subject: string): Promise<boolean> {
    const hash = createHash('sha256').update(subject).digest('base64url');
    const hits = await this.repository.hit(`${limit.name}:${hash}`, limit.windowSeconds);
    return hits <= limit.max;
  }
}
