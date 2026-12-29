import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { RateLimitModule } from '../rate-limit/rate-limit.module.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { PasswordService, RANGE_FETCH } from './password.service.js';

@Module({
  imports: [AuditModule, RateLimitModule, UsersModule],
  controllers: [AuthController],
  providers: [AuthService, AuthRepository, PasswordService, { provide: RANGE_FETCH, useValue: fetch }],
})
export class AuthModule {}
