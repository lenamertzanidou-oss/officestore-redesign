const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID,createHash,randomBytes}=require('node:crypto');
const {createApp}=require('../dist/app.js');
const {readConfig}=require('../dist/config.js');
const {createDatabaseClient}=require('../dist/database.js');
const {deliveryDateAllowed}=require('../dist/orders.js');
const url=process.env.DATABASE_URL;
if(!url)throw new Error('DATABASE_URL required');
const target=new URL(url);
if(!['localhost','127.0.0.1','[::1]'].includes(target.hostname)||target.pathname!=='/officestore_test')throw new Error('Orders tests require local officestore_test');
test('delivery calendar uses Yerevan cutoff, excludes Sunday and invalid dates',()=>{
  assert.equal(deliveryDateAllowed('2026-12-26',new Date('2026-12-25T13:59:00Z')),true);
  assert.equal(deliveryDateAllowed('2026-12-26',new Date('2026-12-25T14:00:00Z')),false);
  assert.equal(deliveryDateAllowed('2026-12-28',new Date('2026-12-25T14:00:00Z')),true);
  assert.equal(deliveryDateAllowed('2026-12-27',new Date('2026-12-25T13:59:00Z')),false);
  assert.equal(deliveryDateAllowed('2026-12-32',new Date('2026-12-25T13:59:00Z')),false);
});
test('orders validate price, stock and quantities, reserve once, protect ownership and release on cancellation',async()=>{
  const db=createDatabaseClient(url);const app=await createApp(readConfig({DATABASE_URL:url}),true);
  const tag=randomUUID(), origin='http://127.0.0.1:5173';
  let a,b,cat,p;
  const createdIds=[];
  try{
    const makeUser=async label=>{
      const token=randomBytes(32).toString('base64url');
      const u=await db.user.create({data:{email:label+tag+'@example.test',profile:{create:{firstName:'Demo',lastName:'Customer',phone:'099000000'}},sessions:{create:{tokenHash:createHash('sha256').update(token).digest('hex'),expiresAt:new Date(Date.now()+3600000)}}}});
      return {id:u.id,cookie:'os_session='+token};
    };
    a=await makeUser('a');b=await makeUser('b');
    cat=await db.category.create({data:{slug:'order-'+tag,name:'Order fixture'}});
    p=await db.product.create({data:{slug:'order-'+tag,sku:'order-'+tag,name:'Block fixture',priceMinor:12345,categoryId:cat.id,minQuantity:2,quantityStep:2,packSize:12,isActive:true,isDemo:false,inventory:{create:{onHand:6}}}});
    const now=new Date();let date;
    for(let i=0;i<40;i++){const d=new Date(+now+i*86400000).toISOString().slice(0,10);if(deliveryDateAllowed(d,now)){date=d;break;}}
    assert.ok(date);
    await app.listen(0,'127.0.0.1');const base='http://127.0.0.1:'+app.getHttpServer().address().port+'/api/v1/orders';
    const call=async(path='',body,who=a,protectedRequest=true)=>fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...(who?{Cookie:who.cookie}:{}),...(body!==undefined?{'Content-Type':'application/json',...(protectedRequest?{Origin:origin,'X-OfficeStore-Request':'1'}:{})}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
    const payload=(qty=2,who=a)=>({customerId:who?.id||null,idempotencyKey:randomUUID(),firstName:'Demo',lastName:'Buyer',phone:'099000000',email:'demo@example.test',address:'Demo',city:'Երևան',deliveryNotes:'',deliveryDate:date,paymentMethod:'cash',expectedTotalMinor:qty*12345+60000,lines:[{id:p.id,quantity:qty,expectedUnitPriceMinor:12345,expectedPackSize:12}]});
    assert.equal((await call('',payload(),a,false)).status,403);
    assert.equal((await call('',{...payload(),customerId:b.id})).status,409);
    assert.equal((await call('',{...payload(),paymentMethod:'card'})).status,400);
    assert.equal((await call('',payload(3))).status,409);
    assert.equal((await call('',{...payload(),expectedTotalMinor:1})).status,409);
    assert.equal((await call('',{...payload(),lines:[{...payload().lines[0],expectedPackSize:1}]})).status,409);
    assert.equal((await call('',{...payload(),deliveryDate:'2000-01-01'})).status,409);
    await db.category.update({where:{id:cat.id},data:{isActive:false}});
    assert.equal((await call('',payload())).status,409);
    await db.category.update({where:{id:cat.id},data:{isActive:true}});
    const request=payload(4);
    const responses=await Promise.all([call('',request),call('',request)]);
    for(const r of responses)assert.equal(r.status,200,await r.clone().text());
    const [first,replay]=await Promise.all(responses.map(r=>r.json()));createdIds.push(first.id);
    assert.equal(first.id,replay.id);assert.equal(first.totalMinor,109380);assert.equal(first.lines[0].packSize,12);assert.equal(first.paymentStatus,'PENDING');assert.equal(first.contactSnapshot,undefined);
    assert.equal((await db.inventory.findUnique({where:{productId:p.id}})).reserved,4);
    assert.equal((await call('',{...request,deliveryNotes:'changed'})).status,409);
    assert.equal((await call('',payload(4))).status,409);
    const guest=payload(2,null);
    const races=await Promise.all([call('',guest,null),call('',payload(2,b),b)]);
    assert.deepEqual(races.map(r=>r.status).sort(),[200,409]);
    for(const r of races)if(r.ok)createdIds.push((await r.json()).id);
    assert.equal((await db.inventory.findUnique({where:{productId:p.id}})).reserved,6);
    assert.equal((await call('',undefined,null)).status,401);
    const own=await (await call()).json();assert.equal(own.total,1);assert.equal(own.orders[0].id,first.id);
    const other=await (await call('',undefined,b)).json();assert.ok(other.orders.every(o=>o.id!==first.id));
    assert.equal((await call('/'+first.id+'/cancel',{},b)).status,404);
    const cancelled=await (await call('/'+first.id+'/cancel',{})).json();assert.equal(cancelled.status,'CANCELLED');assert.equal(cancelled.paymentStatus,'CANCELLED');
    assert.equal((await call('/'+first.id+'/cancel',{})).status,200);
    assert.equal((await db.inventory.findUnique({where:{productId:p.id}})).reserved,2);
  }finally{
    if(p){const orders=await db.order.findMany({where:{lines:{some:{productId:p.id}}},select:{id:true}});const ids=orders.map(o=>o.id);await db.payment.deleteMany({where:{orderId:{in:ids}}});await db.orderLine.deleteMany({where:{orderId:{in:ids}}});await db.order.deleteMany({where:{id:{in:ids}}});await db.inventory.deleteMany({where:{productId:p.id}});await db.product.delete({where:{id:p.id}});}
    if(cat)await db.category.delete({where:{id:cat.id}});
    if(a||b)await db.user.deleteMany({where:{id:{in:[a?.id,b?.id].filter(Boolean)}}});
    await app.close();await db.$disconnect();
  }
});
