import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { GeoModule } from '../geo/geo.module.js';
import { UsersModule } from '../users/users.module.js';
import { AdditionsService } from './additions.service.js';
import { DataController } from './data.controller.js';
import { ExportService } from './export.service.js';
import { PlacesController } from './places.controller.js';
import { PlacesRepository } from './places.repository.js';
import { PlacesService } from './places.service.js';
import { SearchController } from './search.controller.js';

@Module({
  imports: [AuditModule, GeoModule, UsersModule],
  controllers: [PlacesController, SearchController, DataController],
  providers: [PlacesService, AdditionsService, ExportService, PlacesRepository],
})
export class PlacesModule {}
