import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard } from '../../common/auth.js';
import { AuditModule } from '../audit/audit.module.js';
import { LogsModule } from '../logs/logs.module.js';
import { RateLimitModule } from '../rate-limit/rate-limit.module.js';
import { UsersModule } from '../users/users.module.js';
import { AccountController } from './account.controller.js';
import { AccountService } from './account.service.js';
import { AuthController } from './auth.controller.js';
import { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { GoogleClient, GOOGLE_FETCH } from './google.client.js';
import { GoogleController } from './google.controller.js';
import { GoogleService } from './google.service.js';
import { IpLimitService } from './ip-limit.service.js';
import { PasswordResetService } from './password-reset.service.js';
import { PasswordService, RANGE_FETCH } from './password.service.js';
import { SessionRepository } from './session.repository.js';
import { SessionService } from './session.service.js';

@Module({
  imports: [AuditModule, LogsModule, RateLimitModule, UsersModule],
  controllers: [AuthController, AccountController, GoogleController],
  providers: [
    AuthService,
    AuthRepository,
    AccountService,
    PasswordResetService,
    GoogleService,
    GoogleClient,
    IpLimitService,
    PasswordService,
    SessionService,
    SessionRepository,
    { provide: RANGE_FETCH, useValue: fetch },
    { provide: GOOGLE_FETCH, useValue: fetch },
    // Applies to every route of the whole API.
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AuthModule {}
