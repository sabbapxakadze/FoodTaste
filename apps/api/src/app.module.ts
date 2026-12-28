import { Module } from '@nestjs/common';
import { DatabaseModule } from './infra/database.js';
import { HealthModule } from './modules/health/health.module.js';

@Module({ imports: [DatabaseModule, HealthModule] })
export class AppModule {}
