import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adminApi,adminError} from '../src/utils/adminApi.js';
test('admin requests use isolated same-origin routes, credentials and mutation protection',async()=>{
  const original=globalThis.fetch,seen=[];
  globalThis.fetch=async(path,opts)=>{seen.push({path,opts});return new Response(JSON.stringify({ok:true}),{status:200});};
  try{
    await adminApi.login({email:'admin@example.test',password:'  test password  '});
    await adminApi.products({q:'tea & coffee',page:2,active:''});
    await adminApi.saveProduct('product/1',{name:'Product'});
    await adminApi.orderAction('order/2',{action:'advance',expectedUpdatedAt:'test'});
    assert.equal(seen[0].path,'/api/v1/admin/login');
    assert.equal(JSON.parse(seen[0].opts.body).password,'  test password  ');
    assert.equal(seen[0].opts.credentials,'same-origin');
    assert.equal(seen[0].opts.headers['X-OfficeStore-Request'],'1');
    assert.equal(seen[1].path,'/api/v1/admin/products?q=tea+%26+coffee&page=2');
    assert.equal(seen[1].opts.cache,'no-store');
    assert.equal(seen[2].path,'/api/v1/admin/products/product%2F1');
    assert.equal(seen[2].opts.method,'PATCH');
    assert.equal(seen[3].path,'/api/v1/admin/orders/order%2F2/action');
    assert.equal(seen[3].opts.headers['X-OfficeStore-Request'],'1');
    globalThis.fetch=async()=>new Response(JSON.stringify({code:'STALE_EDIT'}),{status:409});
    await assert.rejects(adminApi.saveProduct('p',{}),e=>e.status===409&&e.code==='STALE_EDIT'&&adminError(e).includes('changed'));
  }finally{globalThis.fetch=original;}
});
