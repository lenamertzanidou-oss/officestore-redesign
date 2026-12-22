require('dotenv/config');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Client } = require('pg');
const { createDatabaseClient } = require('../dist/database.js');
const { createApp } = require('../dist/app.js');
const { readConfig } = require('../dist/config.js');

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL must point to a migrated local officestore_test database');
const target = new URL(url);
if (!['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname) || target.pathname !== '/officestore_test') {
  throw new Error('Database integration tests may only run against the local officestore_test database');
}

test('Prisma can query migrated schema and API readiness is green', async () => {
  const db = createDatabaseClient(url);
  const app = await createApp(readConfig({ DATABASE_URL: url }), true);
  try {
    assert.equal(typeof await db.product.count(), 'number');
    await app.listen(0, '127.0.0.1');
    const { port } = app.getHttpServer().address();
    const response = await fetch(`http://127.0.0.1:${port}/api/v1/ready`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ready', database: 'ok' });
  } finally {
    await app.close();
    await db.$disconnect();
  }
});

test('real PostgreSQL enforces uniqueness, stock, money, water quantity/payment and scheduling constraints', async () => {
  const c = new Client({ connectionString: url });
  await c.connect();
  const key = randomUUID();
  const ids = Object.fromEntries(['user','category','product','order','line','subscription','run'].map(name => [name, `${name}-${key}`]));
  async function reject(sql, params, code, constraint) {
    await c.query('SAVEPOINT expected_violation');
    try {
      await assert.rejects(c.query(sql, params), error => error.code === code && (!constraint || error.constraint === constraint));
    } finally {
      await c.query('ROLLBACK TO SAVEPOINT expected_violation');
      await c.query('RELEASE SAVEPOINT expected_violation');
    }
  }
  try {
    await c.query('BEGIN');
    await c.query('INSERT INTO users(id,email,"updatedAt") VALUES ($1,$2,now())', [ids.user, `${key}@example.test`]);
    await reject('INSERT INTO users(id,email,"updatedAt") VALUES ($1,$2,now())', [`duplicate-${key}`, `${key}@example.test`], '23505', 'users_email_key');
    await c.query('INSERT INTO categories(id,slug,name,"updatedAt") VALUES ($1,$1,\'Fixture\',now())', [ids.category]);
    await c.query('INSERT INTO products(id,sku,slug,name,"priceMinor","categoryId","updatedAt") VALUES ($1,$1,$1,\'Fixture\',50000,$2,now())', [ids.product, ids.category]);
    await reject('UPDATE products SET "priceMinor"=-1 WHERE id=$1', [ids.product], '23514', 'products_price_nonnegative');
    await c.query('INSERT INTO inventory("productId","onHand",reserved,"updatedAt") VALUES ($1,10,2,now())', [ids.product]);
    await reject('UPDATE inventory SET reserved=11 WHERE "productId"=$1', [ids.product], '23514', 'inventory_valid_stock');
    await c.query(`INSERT INTO orders(id,"orderNumber","customerId","customerType","contactSnapshot","deliveryAddress","paymentMethod","subtotalMinor","totalMinor","updatedAt") VALUES ($1,$1,$2,'PERSONAL','{}','{}','CASH',100000,100000,now())`, [ids.order, ids.user]);
    await reject('UPDATE orders SET "totalMinor"=1 WHERE id=$1', [ids.order], '23514', 'order_totals_valid');
    await c.query(`INSERT INTO order_lines(id,"orderId","productId","skuSnapshot","nameSnapshot",quantity,"unitPriceMinor","lineTotalMinor") VALUES ($1,$2,$3,'DEMO','Fixture',2,50000,100000)`, [ids.line, ids.order, ids.product]);
    await reject('UPDATE order_lines SET quantity=0 WHERE id=$1', [ids.line], '23514', 'order_line_totals_valid');
    await c.query(`INSERT INTO water_subscriptions(id,"customerId","productId","customerType","contactSnapshot","deliveryAddress",quantity,"paymentMethod","nextDeliveryDate","updatedAt") VALUES ($1,$2,$3,'PERSONAL','{}','{}',2,'CASH','2027-01-04',now())`, [ids.subscription, ids.user, ids.product]);
    await reject('UPDATE water_subscriptions SET quantity=1 WHERE id=$1', [ids.subscription], '23514', 'water_minimum_quantity');
    await reject(`UPDATE water_subscriptions SET "customerType"='CORPORATE' WHERE id=$1`, [ids.subscription], '23514', 'water_allowed_payment_method');
    await reject(`UPDATE water_subscriptions SET "nextDeliveryDate"='2027-01-03' WHERE id=$1`, [ids.subscription], '23514', 'water_next_delivery_no_sunday');
    await c.query('INSERT INTO subscription_days("subscriptionId","monthDay") VALUES ($1,4)', [ids.subscription]);
    await reject('INSERT INTO subscription_days("subscriptionId","monthDay") VALUES ($1,32)', [ids.subscription], '23514', 'monthly_day_range');
    await c.query(`INSERT INTO recurring_order_runs(id,"subscriptionId","deliveryDate","updatedAt") VALUES ($1,$2,'2027-01-04',now())`, [ids.run, ids.subscription]);
    await reject(`INSERT INTO recurring_order_runs(id,"subscriptionId","deliveryDate","updatedAt") VALUES ($1,$2,'2027-01-04',now())`, [`duplicate-run-${key}`, ids.subscription], '23505');
    await reject(`UPDATE recurring_order_runs SET "deliveryDate"='2027-01-03' WHERE id=$1`, [ids.run], '23514', 'recurring_delivery_no_sunday');
  } finally {
    await c.query('ROLLBACK');
    await c.end();
  }
});
