import 'dotenv/config';
import { readConfig } from './config';
import { createDatabaseClient } from './database';

async function main() {
  const url = readConfig().databaseUrl;
  if (!url) throw new Error('DATABASE_URL is required');
  // Guard against accidentally importing fictional products into a production DB.
  const parsed = new URL(url);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname) || !['/officestore_dev', '/officestore_test'].includes(parsed.pathname)) {
    throw new Error('Demo seed is restricted to local officestore_dev/officestore_test databases');
  }
  const db = createDatabaseClient(url);
  try {
    await db.$transaction(async tx => {
      const category = await tx.category.upsert({
        where: { slug: 'demo-catalog' }, update: {},
        create: { slug: 'demo-catalog', name: 'Demo only — not for sale', isActive: false },
      });
      await tx.product.upsert({
        where: { sku: 'DEMO-NOTEBOOK-001' }, update: {},
        create: { sku: 'DEMO-NOTEBOOK-001', slug: 'demo-notebook-001', name: 'Demo notebook (fictional)', categoryId: category.id, priceMinor: 50000, isActive: false, inventory: { create: { onHand: 10 } } },
      });
    });
    console.log('Inactive fictional catalog seed completed. No customer or payment data added.');
  } finally {
    await db.$disconnect();
  }
}

main().catch(() => { console.error('Demo seed failed; check local database configuration and migrations.'); process.exitCode = 1; });
