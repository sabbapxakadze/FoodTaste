import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { GeoModule } from '../geo/geo.module.js';
import { MediaModule } from '../media/media.module.js';
import { PlacesModule } from '../places/places.module.js';
import { RateLimitModule } from '../rate-limit/rate-limit.module.js';
import { UsersModule } from '../users/users.module.js';
import { LogsController, MyLogsController } from './logs.controller.js';
import { LogsRepository } from './logs.repository.js';
import { LogsService } from './logs.service.js';
import { PhotosService } from './photos.service.js';
import {
  HighlightsController,
  PhotosController,
  PlaceLogsController,
  ProfilesController,
} from './public.controller.js';
import { ReadingService } from './reading.service.js';
import { ScoresRepository } from './scores.repository.js';
import { ScoresService } from './scores.service.js';
import { VisibilityService } from './visibility.service.js';

@Module({
  imports: [AuditModule, GeoModule, MediaModule, PlacesModule, RateLimitModule, UsersModule],
  controllers: [
    LogsController,
    MyLogsController,
    ProfilesController,
    PlaceLogsController,
    PhotosController,
    HighlightsController,
  ],
  providers: [
    LogsService,
    ReadingService,
    PhotosService,
    ScoresService,
    VisibilityService,
    LogsRepository,
    ScoresRepository,
  ],
  exports: [LogsService, PhotosService],
})
export class LogsModule {}
