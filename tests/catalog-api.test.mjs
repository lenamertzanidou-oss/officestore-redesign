import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchCatalog, isPurchasable, isValidQuantity, maxOrderQuantity, normalizeQuantity, quantityNotice, sellingUnit, reconcileCart, hasProductDiscount } from '../src/utils/catalogApi.js';
const base={id:1,slug:'water',name:'Water',sku:'DEMO-1',price:100,oldPrice:null,stock:5,minQty:2,quantityStep:1,packSize:1,categoryPath:['water'],specs:[],images:[{url:'/assets/test.png',alt:'Water'}],createdAt:'2026-12-22T00:00:00Z'};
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
    for(const invalid of [{quantityStep:0},{quantityStep:3},{packSize:0}]){
      globalThis.fetch=async()=>({ok:true,json:async()=>({...data,products:[{...base,...invalid}]})});
      await assert.rejects(fetchCatalog(),/CATALOG_INVALID_RESPONSE/);
    }
  } finally {globalThis.fetch=original;}
});

test('minimum order, selling increments, and remaining stock are enforced together',()=>{
  const p={...base,minQty:6,quantityStep:3,stock:17};
  assert.equal(maxOrderQuantity(p),15);
  assert.equal(isValidQuantity(p,3),false);
  assert.equal(isValidQuantity(p,6),true);
  assert.equal(isValidQuantity(p,7),false);
  assert.equal(isValidQuantity(p,12,6),false);
  assert.equal(isValidQuantity(p,9,6),true);
  assert.equal(normalizeQuantity(p,14),12);
  assert.equal(normalizeQuantity(p,99),15);
  assert.equal(normalizeQuantity(p,6,12),0);
  assert.deepEqual(reconcileCart([{id:p.id,quantity:16}],[p]),[{id:p.id,quantity:15}]);
  assert.deepEqual(reconcileCart([{id:p.id,quantity:6}],[{...p,stock:5}]),[]);
});
test('block quantity and price count whole sellable blocks, not individual contents',()=>{
  const p={...base,minQty:1,quantityStep:1,packSize:12,stock:4,price:1920};
  const [line]=reconcileCart([{id:p.id,quantity:2}],[p]);
  assert.equal(line.quantity,2);
  assert.equal(line.quantity*p.price,3840);
  assert.equal(line.quantity*p.packSize,24);
  assert.equal(sellingUnit(p),'բլոկ');
  assert.match(quantityNotice(p),/12 հատ/);
  assert.equal(isValidQuantity(p,3,2),false);
});

test('minimum-order labels use hats for individual products and blocks for pack products',()=>{
  assert.equal(sellingUnit(base),'հատ');
  assert.equal(quantityNotice(base),'Նվազ.՝ 2 հատ');
  assert.equal(quantityNotice({...base,minQty:4,quantityStep:2}), 'Նվազ.՝ 4 հատ · Քայլ՝ 2');
  assert.equal(quantityNotice({...base,minQty:2,packSize:12}), '1 բլոկ = 12 հատ · Նվազ.՝ 2 բլոկ');
});
test('discount presentation depends on a valid previous price, not on the badge',()=>{
  assert.equal(hasProductDiscount({...base,oldPrice:125,badge:null}),true);
  assert.equal(hasProductDiscount({...base,price:0,oldPrice:125}),true);
  for(const oldPrice of [null,100,99,'125',Infinity])assert.equal(hasProductDiscount({...base,oldPrice,badge:'-10%'}),false);
});

test('limited offers use a real deadline without changing catalog prices',async()=>{
  const {activeLimitedDeals,dealCountdown,toYerevanInput,fromYerevanInput}=await import('../src/utils/limitedDeals.js');
  const now=Date.parse('2026-12-24T08:00:00.000Z');
  const future={...base,oldPrice:125,limitedDealEndsAt:'2026-12-25T09:02:03.000Z'};
  const expired={...future,id:2,limitedDealEndsAt:new Date(now).toISOString()};
  assert.deepEqual(activeLimitedDeals([future,expired,{...base,id:3,oldPrice:125},base],now).map(p=>p.id),[1,3]);
  assert.deepEqual(dealCountdown(future.limitedDealEndsAt,now),['01','01','02','03']);
  assert.deepEqual(dealCountdown(expired.limitedDealEndsAt,now),['00','00','00','00']);
  assert.equal(dealCountdown(null,now),null);
  assert.equal(expired.price,100);
  assert.equal(toYerevanInput(future.limitedDealEndsAt),'2026-12-25T13:02');
  assert.equal(fromYerevanInput('2026-12-25T13:02'),'2026-12-25T09:02:00.000Z');
  assert.equal(fromYerevanInput(''),null);
  assert.throws(()=>fromYerevanInput('2026-02-30T12:00'));
});
