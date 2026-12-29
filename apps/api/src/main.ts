import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { CONFIG, type Config } from './infra/config.js';
import { appOptions, setupApp } from './setup.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule, appOptions);
setupApp(app);
const { PORT, HOST } = app.get<Config>(CONFIG);
await app.listen(PORT, HOST);
