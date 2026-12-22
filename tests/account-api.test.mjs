import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accountApi, accountErrorMessage } from '../src/utils/accountApi.js';

test('account API uses relative proxy, cookie credentials, CSRF header, and preserves passwords', async t=>{
  const calls=[];
  t.mock.method(globalThis,'fetch',async (path,options)=>{calls.push({path,options});return new Response(JSON.stringify({email:'fixture@example.test'}),{status:200});});
  await accountApi.login({email:'fixture@example.test',password:' long passphrase '});
  assert.equal(calls[0].path,'/api/v1/auth/login');
  assert.equal(calls[0].options.credentials,'same-origin');
  assert.equal(calls[0].options.headers['X-OfficeStore-Request'],'1');
  assert.equal(JSON.parse(calls[0].options.body).password,' long passphrase ');
  await accountApi.defaultAddress('id / x');
  assert.equal(calls[1].path,'/api/v1/account/addresses/id%20%2F%20x/default');
});
test('only 401 is a signed-out state; failed API does not create a fake local account',async t=>{
  const mock=t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({code:'INVALID_SESSION'}),{status:401}));
  assert.equal(await accountApi.me(),null);
  mock.mock.mockImplementation(async()=>new Response('Gateway unavailable',{status:502}));
  await assert.rejects(accountApi.me(),err=>err.status===502);
  assert.notEqual(accountErrorMessage({code:'INVALID_CREDENTIALS'}),accountErrorMessage({code:'TRY_LATER'}));
});
