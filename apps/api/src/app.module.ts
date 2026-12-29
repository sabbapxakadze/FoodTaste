import { Module } from '@nestjs/common';
import { DatabaseModule } from './infra/database.js';
import { MailerModule } from './infra/mailer.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { LogsModule } from './modules/logs/logs.module.js';
import { ModerationModule } from './modules/moderation/moderation.module.js';
import { PlacesModule } from './modules/places/places.module.js';

@Module({
  imports: [
    DatabaseModule,
    MailerModule,
    HealthModule,
    AuthModule,
    PlacesModule,
    LogsModule,
    ModerationModule,
  ],
})
export class AppModule {}
