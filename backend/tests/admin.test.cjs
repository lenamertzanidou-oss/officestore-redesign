const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID,randomBytes,createHash}=require('node:crypto');
const {createApp}=require('../dist/app.js');
const {readConfig}=require('../dist/config.js');
const {createDatabaseClient}=require('../dist/database.js');
const {hashPassword}=require('../dist/password.js');
const {resetAdminPassword}=require('../dist/admin-credentials.js');
const {deliveryDateAllowed}=require('../dist/orders.js');
const url=process.env.DATABASE_URL;
if(!url)throw new Error('DATABASE_URL required');
const target=new URL(url);
if(!['localhost','127.0.0.1','[::1]'].includes(target.hostname)||target.pathname!=='/officestore_test')throw new Error('Admin tests require local officestore_test');
test('admin isolation, catalog edits, stock reservations, audited order lifecycle',async()=>{
  const db=createDatabaseClient(url),app=await createApp(readConfig({DATABASE_URL:url}),true),tag=randomUUID();
  let admin,customer,c,product;const orderIds=[];
  const pwd='test-password-'+tag,email='admin-'+tag+'@example.test',origin='http://127.0.0.1:5173';
  try{
    const pass=await hashPassword(pwd);
    admin=await db.user.create({data:{email,passwordHash:pass,role:'ADMIN'}});
    const token=randomBytes(32).toString('base64url');
    customer=await db.user.create({data:{email:'customer-'+tag+'@example.test',passwordHash:pass,role:'CUSTOMER',profile:{create:{firstName:'Test',lastName:'Customer'}},sessions:{create:{tokenHash:createHash('sha256').update(token).digest('hex'),expiresAt:new Date(Date.now()+3600000)}}}});
    await app.listen(0,'127.0.0.1');const base='http://127.0.0.1:'+app.getHttpServer().address().port+'/api/v1';
    let cookie;
    const call=(path,{method='GET',body,cookies=cookie,protect=true}={})=>fetch(base+path,{method,headers:{...(cookies?{Cookie:cookies}:{}),...(method!=='GET'&&protect?{Origin:origin,'X-OfficeStore-Request':'1'}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
    const json=async(r,status=200)=>{assert.equal(r.status,status,await r.clone().text());return r.json();};
    assert.equal((await call('/admin/products',{cookies:''})).status,401);
    assert.equal((await call('/admin/orders',{cookies:'os_session='+token})).status,401);
    assert.equal((await call('/admin/login',{method:'POST',body:{email:customer.email,password:pwd}})).status,401);
    assert.equal((await call('/auth/login',{method:'POST',body:{email,password:pwd}})).status,401);
    assert.equal((await call('/admin/login',{method:'POST',body:{email,password:pwd},protect:false})).status,403);
    const login=await call('/admin/login',{method:'POST',body:{email,password:pwd}});await json(login);cookie=login.headers.get('set-cookie').split(';')[0];
    assert.match(login.headers.get('set-cookie'),/HttpOnly/);assert.match(login.headers.get('set-cookie'),/Path=\/api\/v1\/admin/);assert.match(login.headers.get('set-cookie'),/SameSite=Strict/);
    assert.equal((await json(await call('/admin/me'))).role,'ADMIN');
    assert.equal((await call('/auth/me',{cookies:cookie.replace('os_admin_session','os_session')})).status,401);
    assert.equal((await call('/admin/me',{cookies:'os_admin_session='+token})).status,401);
    const dashboard=await call('/admin/dashboard');assert.equal(dashboard.headers.get('cache-control'),'no-store');await json(dashboard);
    c=await json(await call('/admin/categories',{method:'POST',body:{slug:'admin-'+tag,name:'Admin test category',parentId:null}}),201);
    const item={sku:'ADMIN-'+tag,slug:'admin-'+tag,name:'Admin test block',categoryId:c.id,description:'Test',priceMinor:12500,oldPriceMinor:null,onHand:8,minQuantity:2,quantityStep:2,packSize:12,unitLabel:'block',visualKey:'water',images:[{url:'https://example.test/product.png',alt:'Test'}],specifications:[],badge:'',isActive:true,isFeatured:false};
    assert.equal((await call('/admin/products',{method:'POST',body:{...item,minQuantity:3}})).status,400);
    assert.equal((await call('/admin/products',{method:'POST',body:{...item,images:[{url:'javascript:alert(1)'}]}})).status,400);
    assert.equal((await call('/admin/products',{method:'POST',body:item,protect:false})).status,403);
    product=await json(await call('/admin/products',{method:'POST',body:item}),201);
    assert.equal(product.isDemo,true);assert.equal(product.inventory.onHand,8);
    const listing=await json(await call('/admin/products?q='+encodeURIComponent(item.sku)));assert.equal(listing.total,1);assert.equal(listing.items[0].id,product.id);
    const publicProduct=await json(await call('/catalog/products/'+item.slug,{cookies:''}));assert.equal(publicProduct.packSize,12);assert.equal(publicProduct.stock,8);
    let deliveryDate;for(let i=0;i<40;i++){const d=new Date(Date.now()+i*86400000).toISOString().slice(0,10);if(deliveryDateAllowed(d)){deliveryDate=d;break;}}
    const createOrder=async()=>{const o=await json(await call('/orders',{method:'POST',cookies:'',body:{customerId:null,idempotencyKey:randomUUID(),firstName:'Demo',lastName:'Buyer',phone:'099000000',address:'Test',city:'Երևան',deliveryDate,paymentMethod:'cash',expectedTotalMinor:85000,lines:[{id:product.id,quantity:2,expectedUnitPriceMinor:12500,expectedPackSize:12}]}}));orderIds.push(o.id);return o;};
    const first=await createOrder(),second=await createOrder();
    const save=(body)=>call('/admin/products/'+product.id,{method:'PATCH',body:{...item,expectedUpdatedAt:product.updatedAt,expectedOnHand:8,...body}});
    assert.equal((await save({onHand:3})).status,409);
    const changed=await json(await save({priceMinor:13000,onHand:10}));assert.equal(changed.inventory.reserved,4);assert.equal(changed.priceMinor,13000);
    assert.equal((await save({onHand:10})).status,409);
    async function getOrder(id){const data=await json(await call('/admin/orders'));return data.items.find(o=>o.id===id);}
    async function action(o,a){return json(await call('/admin/orders/'+o.id+'/action',{method:'POST',body:{action:a,expectedUpdatedAt:o.updatedAt}}));}
    let current=await getOrder(first.id);assert.equal(current.contact.firstName,'Demo');
    assert.equal((await call('/admin/orders/'+first.id+'/action',{method:'POST',body:{action:'paid',expectedUpdatedAt:current.updatedAt}})).status,409);
    const firstVersion=current.updatedAt;current=await action(current,'advance');assert.equal(current.status,'CONFIRMED');
    assert.equal((await call('/admin/orders/'+first.id+'/action',{method:'POST',body:{action:'advance',expectedUpdatedAt:firstVersion}})).status,409);
    current=await action(current,'paid');assert.equal(current.paymentStatus,'PAID');
    assert.equal((await call('/admin/orders/'+first.id+'/action',{method:'POST',body:{action:'cancel',expectedUpdatedAt:current.updatedAt}})).status,409);
    current=await action(current,'advance');assert.equal(current.status,'PROCESSING');
    current=await action(current,'advance');assert.equal(current.status,'OUT_FOR_DELIVERY');
    current=await action(current,'advance');assert.equal(current.status,'DELIVERED');
    let stock=await db.inventory.findUnique({where:{productId:product.id}});assert.equal(stock.onHand,8);assert.equal(stock.reserved,2);
    const other=await action(await getOrder(second.id),'cancel');assert.equal(other.status,'CANCELLED');assert.equal(other.paymentStatus,'CANCELLED');
    stock=await db.inventory.findUnique({where:{productId:product.id}});assert.equal(stock.onHand,8);assert.equal(stock.reserved,0);
    const audits=await json(await call('/admin/audit'));assert.ok(audits.filter(a=>a.actor.email===email).length>=9);
    await assert.rejects(resetAdminPassword(db,customer.email,'new-secure-test-password'),/No active administrator/);
    assert.equal((await db.user.findUnique({where:{id:customer.id}})).passwordHash,pass);
    const newPassword='new-secure-test-password-'+tag;
    await resetAdminPassword(db,email,newPassword);
    assert.equal((await call('/admin/me')).status,401);
    assert.equal((await call('/admin/login',{method:'POST',body:{email,password:pwd}})).status,401);
    const relogin=await call('/admin/login',{method:'POST',body:{email,password:newPassword}});await json(relogin);cookie=relogin.headers.get('set-cookie').split(';')[0];
    await json(await call('/admin/logout',{method:'POST'}));assert.equal((await call('/admin/me')).status,401);
  }finally{
    if(orderIds.length){await db.payment.deleteMany({where:{orderId:{in:orderIds}}});await db.orderLine.deleteMany({where:{orderId:{in:orderIds}}});await db.order.deleteMany({where:{id:{in:orderIds}}});}
    if(admin)await db.adminAudit.deleteMany({where:{actorId:admin.id}});
    if(product){await db.inventory.deleteMany({where:{productId:product.id}});await db.product.delete({where:{id:product.id}});}
    if(c)await db.category.delete({where:{id:c.id}});
    if(admin||customer)await db.user.deleteMany({where:{id:{in:[admin?.id,customer?.id].filter(Boolean)}}});
    await app.close();await db.$disconnect();
  }
});
