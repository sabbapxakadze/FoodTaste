import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import type { HealthResponse } from '@foodtaste/contracts';
import type { Response } from 'express';
import { Public } from '../../common/auth.js';
import { HealthService } from './health.service.js';

@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  async get(@Res({ passthrough: true }) response: Response): Promise<HealthResponse> {
    const result = await this.health.check();
    if (result.status !== 'ok') response.status(HttpStatus.SERVICE_UNAVAILABLE);
    return result;
  }
}
