import test from 'node:test';
import assert from 'node:assert/strict';
import { saveStoredProfile, loadDemoSession, openDemoSession, closeDemoSession, sameAccountContact, saveDemoOrder, readDemoOrders, profileAddresses } from '../src/utils/accountProfile.js';
import { buildUpcomingDeliveries, createWaterSubscription } from '../src/utils/waterSubscriptions.js';
import { recurringPaymentOptions } from '../src/data/paymentMethods.js';

function memoryStorage() {
  const values=new Map();
  return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key)};
}
globalThis.window={localStorage:memoryStorage()};
globalThis.localStorage=window.localStorage;
globalThis.sessionStorage=memoryStorage();

test('local session only resolves the matching saved profile',()=>{
  const personal={email:'person@example.com',type:'personal'};
  const business={email:'business@example.com',type:'corporate'};
  saveStoredProfile(personal);
  assert.equal(loadDemoSession(),null);
  openDemoSession(personal);
  assert.deepEqual(loadDemoSession(),personal);
  saveStoredProfile(business);
  assert.equal(loadDemoSession(),null);
  openDemoSession(business);
  assert.deepEqual(loadDemoSession(),business);
  closeDemoSession();
  assert.equal(loadDemoSession(),null);
});

test('order history is scoped by email',()=>{
  const a={email:'A@example.com'},b={email:'b@example.com'};
  saveDemoOrder({id:'OS-A'},a);saveDemoOrder({id:'OS-B'},b);
  assert.deepEqual(readDemoOrders({email:'a@example.com'}).map(o=>o.id),['OS-A']);
  assert.deepEqual(readDemoOrders(b).map(o=>o.id),['OS-B']);
  assert.deepEqual(readDemoOrders(null),[]);
});
test('subscription contact matching respects email and legacy phone',()=>{
  assert.equal(sameAccountContact({email:'A@example.com'},{email:'a@example.com'}),true);
  assert.equal(sameAccountContact({email:'a@example.com',phone:'099111222'},{email:'b@example.com',phone:'099111222'}),false);
  assert.equal(sameAccountContact({phone:'099111222'},{phone:'+374 99 111222'}),true);
  assert.equal(sameAccountContact({},{}),false);
});
test('address fallback does not invent addresses',()=>{
  assert.deepEqual(profileAddresses(null),[]);
  assert.deepEqual(profileAddresses({addresses:[{id:'a'}]}),[{id:'a'}]);
});
test('payment rules and future non-Sunday delivery dates are preserved',()=>{
  assert.deepEqual(recurringPaymentOptions('personal').map(o=>o.id),['cash','card','idram','telcell']);
  assert.deepEqual(recurringPaymentOptions('corporate').map(o=>o.id),['bank_transfer']);
  const dates=buildUpcomingDeliveries({type:'monthly',monthDays:[6,7]},new Date(2026,11,5),2);
  assert.equal(dates[0],'2026-12-07');
  assert.equal(new Set(dates).size,dates.length);
  assert.equal(createWaterSubscription({customerType:'corporate',paymentMethod:'cash',schedule:{type:'monthly',monthDays:[5]}}).paymentMethod,'bank_transfer');
});
