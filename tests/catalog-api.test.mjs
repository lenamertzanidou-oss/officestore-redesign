import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchCatalog, isPurchasable, reconcileCart } from '../src/utils/catalogApi.js';
const base={id:1,slug:'water',name:'Water',sku:'DEMO-1',price:100,oldPrice:null,stock:5,minQty:2,categoryPath:['water'],specs:[],images:[{url:'/assets/test.png',alt:'Water'}],createdAt:'2026-12-22T00:00:00Z'};
test('cart uses catalog stock, minimum quantity, exact IDs and merges duplicate lines',()=>{
  const products=[base,{...base,id:'real',stock:1,minQty:2},{...base,id:2,stock:0}];
  assert.equal(isPurchasable(products[1]),false);
  assert.deepEqual(reconcileCart([{id:1,quantity:1},{id:1,quantity:10},{id:'1',quantity:3},{id:'real',quantity:2},{id:2,quantity:4}],products),[{id:1,quantity:5}]);
  assert.deepEqual(reconcileCart([{id:1,quantity:0}],products),[]);
});
test('catalog API refuses failed or malformed responses, preserves real data',async()=>{
  const original=globalThis.fetch;
  try {
    const data={mode:'demo',products:[base],categories:[],subcategories:[]};
    globalThis.fetch=async(url,options)=>{assert.equal(url,'/api/v1/catalog');assert.equal(options.cache,'no-store');return {ok:true,json:async()=>data};};
    assert.deepEqual(await fetchCatalog(),data);
    globalThis.fetch=async()=>({ok:false,status:503});
    await assert.rejects(fetchCatalog(),/CATALOG_HTTP_503/);
    globalThis.fetch=async()=>({ok:true,json:async()=>({...data,products:[{...base,stock:-1}]})});
    await assert.rejects(fetchCatalog(),/CATALOG_INVALID_RESPONSE/);
  } finally {globalThis.fetch=original;}
});
