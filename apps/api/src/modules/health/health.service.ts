import { Injectable, Logger } from '@nestjs/common';
import type { HealthResponse } from '@foodtaste/contracts';
import { HealthRepository } from './health.repository.js';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(private readonly repository: HealthRepository) {}

  async check(): Promise<HealthResponse> {
    try {
      await this.repository.ping();
      return { status: 'ok', database: 'up' };
    } catch (error) {
      this.logger.error('Database check failed', error instanceof Error ? error.stack : error);
      return { status: 'degraded', database: 'down' };
    }
  }
}
