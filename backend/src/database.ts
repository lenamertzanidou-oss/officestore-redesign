import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';

export function createDatabaseClient(connectionString: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: 3000, statement_timeout: 3000, max: 5 }) });
}

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  readonly client?: PrismaClient;

  constructor(databaseUrl?: string) {
    if (databaseUrl) this.client = createDatabaseClient(databaseUrl);
  }

  async readiness(): Promise<'ok' | 'not_configured' | 'unavailable' | 'migration_required'> {
    if (!this.client) return 'not_configured';
    try {
      // Liveness is independent of the database. Readiness additionally checks
      // the expected migrations are recorded and the store tables can be reached.
      const [schema] = await this.client.$queryRaw<Array<{ migrated: boolean }>>`
        SELECT to_regclass('public._prisma_migrations') IS NOT NULL
          AND to_regclass('public.users') IS NOT NULL
          AND to_regclass('public.recurring_order_runs') IS NOT NULL
          AND to_regclass('public.sessions') IS NOT NULL
          AND to_regclass('public.admin_sessions') IS NOT NULL
          AND to_regclass('public.admin_audits') IS NOT NULL
          AND to_regclass('public.catalog_media') IS NOT NULL
          AND to_regclass('public.inventory_movements') IS NOT NULL AS migrated`;
      if (!schema?.migrated) return 'migration_required';
      const [migration] = await this.client.$queryRaw<Array<{ applied: boolean }>>`
        SELECT count(DISTINCT migration_name) = 8 AS applied FROM "_prisma_migrations" WHERE migration_name IN ('202612220001_initial_store', '202612220002_customer_auth', '202612220003_catalog', '202612230004_quantity_rules', '202612230005_orders', '202612230006_admin','202612230007_catalog_management','202612240008_limited_deals')
          AND finished_at IS NOT NULL AND rolled_back_at IS NULL`;
      return migration?.applied ? 'ok' : 'migration_required';
    } catch {
      // Avoid exposing connection strings or database details in public responses.
      return 'unavailable';
    }
  }

  async onModuleDestroy() {
    await this.client?.$disconnect();
  }
}
