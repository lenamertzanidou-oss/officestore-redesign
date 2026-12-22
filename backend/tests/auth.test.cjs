require('dotenv/config');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, createHash } = require('node:crypto');
const { createApp } = require('../dist/app.js');
const { readConfig } = require('../dist/config.js');
const { createDatabaseClient } = require('../dist/database.js');
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL must point to local officestore_test');
const target = new URL(url);
if (!['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) || target.pathname !== '/officestore_test') throw new Error('Tests require local officestore_test');

test('customer registration, password hashing, session, profile and address isolation', async () => {
  const db = createDatabaseClient(url);
  const app = await createApp(readConfig({ DATABASE_URL: url }), true);
  const tag = randomUUID();
  const a = `${tag}@example.test`;
  const b = `${tag}-corp@example.test`;
  const password = 'A fictional passphrase 123';
  const registration = { type: 'personal', firstName: 'Test', lastName: 'Customer', phone: '+374 99 000000', email: a.toUpperCase(), password, termsAccepted: true };
  const address = { label: 'Office', city: 'Yerevan', address: 'Test street', notes: 'Test only' };
  try {
    await app.listen(0, '127.0.0.1');
    const base = `http://127.0.0.1:${app.getHttpServer().address().port}/api/v1`;
    async function call(path, { method = 'GET', body, cookie, origin = 'http://127.0.0.1:5173', custom = true } = {}) {
      const headers = { Origin: origin, ...(custom ? { 'X-OfficeStore-Request': '1' } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) };
      return fetch(base + path, { method, headers, ...(body ? { body: JSON.stringify(body) } : {}) });
    }
    assert.equal((await call('/auth/me')).status, 401);
    assert.equal((await call('/auth/register', { method: 'POST', body: registration, origin: 'https://evil.example' })).status, 403);
    assert.equal((await call('/auth/register', { method: 'POST', body: registration, custom: false })).status, 403);
    assert.equal((await call('/auth/register', { method: 'POST', body: { ...registration, password: 'short' } })).status, 400);
    assert.equal((await call('/auth/register', { method: 'POST', body: { ...registration, role: 'ADMIN' } })).status, 400);
    const registered = await call('/auth/register', { method: 'POST', body: registration });
    assert.equal(registered.status, 201);
    const profile = await registered.json();
    assert.equal(profile.email, a); assert.equal(profile.emailVerified, false); assert.equal(profile.passwordHash, undefined);
    assert.equal(registered.headers.get('cache-control'), 'no-store');
    const setCookie = registered.headers.get('set-cookie');
    assert.match(setCookie, /HttpOnly/); assert.match(setCookie, /SameSite=Strict/);
    const cookieA = setCookie.split(';')[0];
    const stored = await db.user.findUnique({ where: { email: a }, include: { sessions: true } });
    assert.equal(stored.role, 'CUSTOMER'); assert.match(stored.passwordHash, /^scrypt\$/); assert.notEqual(stored.passwordHash, password); assert.equal(stored.sessions.length, 1);
    assert.equal(stored.sessions[0].tokenHash, createHash('sha256').update(cookieA.split('=')[1]).digest('hex'));
    assert.equal((await call('/auth/register', { method: 'POST', body: registration })).status, 409);
    assert.equal((await call('/auth/login', { method: 'POST', body: { email: a, password: 'wrong password' } })).status, 401);
    assert.equal((await (await call('/auth/me', { cookie: cookieA })).json()).email, a);
    const edited = await call('/account/profile', { method: 'PATCH', cookie: cookieA, body: { firstName: 'Updated', lastName: 'Customer', phone: '099000000' } });
    assert.equal(edited.status, 200); assert.equal((await edited.json()).firstName, 'Updated');
    const created = await call('/account/addresses', { method: 'POST', cookie: cookieA, body: address });
    assert.equal(created.status, 201); const withAddress = await created.json(); const addressId = withAddress.addresses[0].id; assert.equal(withAddress.defaultAddressId, addressId);
    const second = await (await call('/account/addresses', { method: 'POST', cookie: cookieA, body: { ...address, label: 'Home' } })).json(); const secondId = second.addresses[1].id;
    const primary = await (await call(`/account/addresses/${secondId}/default`, { method: 'POST', cookie: cookieA })).json(); assert.equal(primary.defaultAddressId, secondId);
    const corp = await call('/auth/register', { method: 'POST', body: { ...registration, email: b, type: 'corporate', organization: 'Test organization', taxId: '12345678', legalAddress: 'Test legal address' } });
    assert.equal(corp.status, 201); const cookieB = corp.headers.get('set-cookie').split(';')[0]; assert.equal((await corp.json()).legalAddress, 'Test legal address');
    assert.equal((await call(`/account/addresses/${addressId}`, { method: 'PATCH', cookie: cookieB, body: address })).status, 404);
    assert.equal((await call(`/account/addresses/${addressId}`, { method: 'DELETE', cookie: cookieB })).status, 404);
    assert.equal((await call(`/account/addresses/${addressId}/default`, { method: 'POST', cookie: cookieB })).status, 404);
    const deleted = await call(`/account/addresses/${secondId}`, { method: 'DELETE', cookie: cookieA }); assert.equal(deleted.status, 200); assert.equal((await deleted.json()).defaultAddressId, addressId);
    const loggedOut = await call('/auth/logout', { method: 'POST', cookie: cookieA }); assert.equal(loggedOut.status, 200); assert.match(loggedOut.headers.get('set-cookie'), /Max-Age=0/);
    assert.equal((await call('/auth/me', { cookie: cookieA })).status, 401);
    const login = await call('/auth/login', { method: 'POST', body: { email: a, password } }); assert.equal(login.status, 200);
    const fresh = login.headers.get('set-cookie').split(';')[0]; assert.notEqual(fresh, cookieA);
    assert.equal((await call('/auth/me', { cookie: fresh })).status, 200);
    await db.session.updateMany({ where: { userId: stored.id }, data: { createdAt: new Date(Date.now() - 200000), expiresAt: new Date(Date.now() - 1000) } });
    assert.equal((await call('/auth/me', { cookie: fresh })).status, 401);
  } finally {
    await app.close();
    await db.user.deleteMany({ where: { email: { in: [a, b] } } });
    await db.$disconnect();
  }
});
