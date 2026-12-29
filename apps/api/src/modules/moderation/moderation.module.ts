import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { LogsModule } from '../logs/logs.module.js';
import { PlacesModule } from '../places/places.module.js';
import { UsersModule } from '../users/users.module.js';
import { ModerationController, ReportsController } from './moderation.controller.js';
import { ModerationRepository } from './moderation.repository.js';
import { ModerationService } from './moderation.service.js';
import { ReportsService } from './reports.service.js';

@Module({
  imports: [AuditModule, LogsModule, PlacesModule, UsersModule],
  controllers: [ReportsController, ModerationController],
  providers: [ModerationService, ReportsService, ModerationRepository],
})
export class ModerationModule {}
