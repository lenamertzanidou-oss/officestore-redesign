import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {orderAttempt} from '../src/utils/orderAttempt.js';
test('identical order retry reuses idempotency key; changed payload gets a new key',async()=>{
  const map=new Map();
  const storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  const payload={firstName:'Test',amount:100};
  const a=await orderAttempt(payload,storage,webcrypto);
  const b=await orderAttempt(payload,storage,webcrypto);
  assert.equal(a.body.idempotencyKey,b.body.idempotencyKey);
  assert.notEqual(a.body.idempotencyKey,(await orderAttempt({...payload,amount:200},storage,webcrypto)).body.idempotencyKey);
  assert.ok([...map.keys()].every(k=>!k.includes('Test')));
  a.complete();assert.notEqual(a.body.idempotencyKey,(await orderAttempt(payload,storage,webcrypto)).body.idempotencyKey);
});
