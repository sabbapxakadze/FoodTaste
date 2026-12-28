import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { CONFIG, type Config } from './infra/config.js';
import { setupApp } from './setup.js';

const app = await NestFactory.create(AppModule);
setupApp(app);
await app.listen(app.get<Config>(CONFIG).PORT);
