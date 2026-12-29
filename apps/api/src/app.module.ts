import { Module } from '@nestjs/common';
import { DatabaseModule } from './infra/database.js';
import { MailerModule } from './infra/mailer.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { HealthModule } from './modules/health/health.module.js';

@Module({ imports: [DatabaseModule, MailerModule, HealthModule, AuthModule] })
export class AppModule {}
