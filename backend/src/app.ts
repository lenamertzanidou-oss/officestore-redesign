import 'reflect-metadata';
import { Controller, Get, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ApiConfig } from './config';

@Controller('health')
class HealthController {
  @Get()
  health() {
    return { status: 'ok', service: 'officestore-api' };
  }
}

@Module({ controllers: [HealthController] })
class AppModule {}

export async function createApp(config: ApiConfig, quiet = false) {
  const app = await NestFactory.create(AppModule, { logger: quiet ? false : undefined });
  app.setGlobalPrefix('api/v1');
  app.enableCors({ origin: config.corsOrigins, credentials: false });
  app.getHttpAdapter().getInstance().disable('x-powered-by');
  app.enableShutdownHooks();
  return app;
}
