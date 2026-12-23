import 'reflect-metadata';
import { Controller, DynamicModule, Get, Module, ServiceUnavailableException } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ApiConfig } from './config';
import { DatabaseService } from './database';
import { CustomerAuth, AuthController, AccountController } from './auth';
import { CatalogController, CatalogService } from './catalog';
import { OrdersController, OrderService } from './orders';
import { AdminController, AdminService } from './admin';
import { AdminAuth } from './admin-auth';
import {MediaController,MediaService,MediaAdminGuard} from './media';

@Controller()
class HealthController {
  constructor(private readonly database: DatabaseService) {}

  @Get('health')
  health() {
    return { status: 'ok', service: 'officestore-api' };
  }

  @Get('ready')
  async ready() {
    const database = await this.database.readiness();
    if (database !== 'ok') throw new ServiceUnavailableException({ status: 'not_ready', database });
    return { status: 'ready', database };
  }
}

@Module({})
class AppModule {
  static register(config: ApiConfig): DynamicModule {
    return {
      module: AppModule,
      controllers: [HealthController, AuthController, AccountController, CatalogController, OrdersController, AdminController, MediaController],
      providers: [MediaService,MediaAdminGuard,{ provide: DatabaseService, useFactory: () => new DatabaseService(config.databaseUrl) },
        { provide: AdminService, useFactory: (database: DatabaseService) => new AdminService(database), inject: [DatabaseService] },
        { provide: AdminAuth, useFactory: (database: DatabaseService, auth: CustomerAuth) => new AdminAuth(database, config, auth), inject: [DatabaseService, CustomerAuth] },
        { provide: OrderService, useFactory: (database: DatabaseService) => new OrderService(database), inject: [DatabaseService] },
        { provide: CatalogService, useFactory: (database: DatabaseService) => new CatalogService(database), inject: [DatabaseService] },
        { provide: CustomerAuth, useFactory: (database: DatabaseService) => new CustomerAuth(database, config), inject: [DatabaseService] }],
    };
  }
}

export async function createApp(config: ApiConfig, quiet = false) {
  const app = await NestFactory.create(AppModule.register(config), { logger: quiet ? false : undefined });
  app.setGlobalPrefix('api/v1');
  app.enableCors({ origin: config.corsOrigins, credentials: false });
  app.getHttpAdapter().getInstance().disable('x-powered-by');
  app.enableShutdownHooks();
  return app;
}
