const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../dist/app.js');
const { readConfig } = require('../dist/config.js');

test('local defaults and configuration validation', () => {
  assert.deepEqual(readConfig({}), {
    host: '127.0.0.1', port: 3001,
    corsOrigins: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  });
  for (const port of ['0', '65536', 'abc', '1.5', ' 3001']) {
    assert.throws(() => readConfig({ API_PORT: port }), /API_PORT/);
  }
  assert.throws(() => readConfig({ DATABASE_URL: 'not-a-url' }), /DATABASE_URL/);
  assert.throws(() => readConfig({ DATABASE_URL: 'https://example.com/db' }), /DATABASE_URL/);
  for (const origin of ['*', 'https://example.com/path', 'ftp://example.com']) {
    assert.throws(() => readConfig({ API_CORS_ORIGINS: origin }));
  }
});

test('health endpoint, missing route, and CORS allowlist', async () => {
  const app = await createApp(readConfig({}), true);
  try {
    await app.listen(0, '127.0.0.1');
    const { port } = app.getHttpServer().address();
    const base = `http://127.0.0.1:${port}`;
    const allowed = await fetch(`${base}/api/v1/health`, { headers: { Origin: 'http://127.0.0.1:5173' } });
    assert.equal(allowed.status, 200);
    assert.deepEqual(await allowed.json(), { status: 'ok', service: 'officestore-api' });
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://127.0.0.1:5173');
    assert.equal(allowed.headers.get('x-powered-by'), null);
    const unlisted = await fetch(`${base}/api/v1/health`, { headers: { Origin: 'https://example.com' } });
    assert.equal(unlisted.headers.get('access-control-allow-origin'), null);
    assert.equal((await fetch(`${base}/api/v1/unknown`)).status, 404);
    const readiness = await fetch(`${base}/api/v1/ready`);
    assert.equal(readiness.status, 503);
    assert.deepEqual(await readiness.json(), { status: 'not_ready', database: 'not_configured' });
  } finally {
    await app.close();
  }
});
