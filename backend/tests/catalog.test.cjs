require('dotenv/config');
const { test }=require('node:test');
const assert=require('node:assert/strict');
const { randomUUID }=require('node:crypto');
const { createApp }=require('../dist/app.js');
const { readConfig }=require('../dist/config.js');
const { createDatabaseClient }=require('../dist/database.js');
const { seedCatalog }=require('../dist/seed-catalog.js');
const url=process.env.DATABASE_URL;
if(!url)throw new Error('DATABASE_URL required');const target=new URL(url);
if(!['localhost','127.0.0.1','[::1]'].includes(target.hostname)||target.pathname!=='/officestore_test')throw new Error('Catalog tests require local officestore_test');

test('prototype seed, public catalog, hierarchy, search/filters, stock and inactive data',async()=>{
  const db=createDatabaseClient(url);const app=await createApp(readConfig({DATABASE_URL:url}),true);const tag=randomUUID();
  let hiddenCat,hiddenProduct,privateProduct;
  try{
    const seed=await seedCatalog(url);assert.equal(seed.fixtureProducts,20);assert.equal(seed.fixtureCategories,33);
    assert.equal((await seedCatalog(url)).created,0);
    const water=await db.product.findUnique({where:{slug:'aparan-water-18-9'}});assert.equal(water.minQuantity,2);assert.equal(water.priceMinor,180000);assert.equal(water.isDemo,true);
    const reserved=await db.inventory.findUnique({where:{productId:water.id}});
    await app.listen(0,'127.0.0.1');const base=`http://127.0.0.1:${app.getHttpServer().address().port}/api/v1/catalog`;
    const get=async path=>{const r=await fetch(base+path);assert.equal(r.status,200,await r.clone().text());return r.json();};
    const cat=await get('');assert.equal(cat.mode,'demo');assert.equal(cat.products.filter(p=>p.isDemo).length,20);assert.ok(cat.categories.some(c=>c.slug==='stationery'));assert.ok(cat.subcategories.some(c=>c.slug==='paper'&&c.parent==='stationery'));
    const publicWater=await get('/products/aparan-water-18-9');assert.equal(publicWater.id,1);assert.equal(publicWater.price,1800);assert.equal(publicWater.minQty,2);assert.equal(publicWater.quantityStep,1);assert.equal(publicWater.packSize,1);assert.equal(publicWater.stock,reserved.onHand-reserved.reserved);assert.equal(publicWater.reserved,undefined);assert.equal(publicWater.category,'water');
    const list=await get('/products?category=stationery&sort=price-asc&limit=2');assert.ok(list.total>=2);assert.equal(list.items.length,2);assert.ok(list.items[0].price<=list.items[1].price);assert.ok(list.items.every(p=>p.categoryPath.includes('stationery')));
    const search=await get('/products?q='+encodeURIComponent('Ապարան'));assert.ok(search.items.some(p=>p.slug==='aparan-water-18-9'));
    const stock=await get('/products?inStock=true&limit=100');assert.ok(stock.items.every(p=>p.stock>=p.minQty));
    assert.equal((await fetch(base+'/products?limit=101')).status,400);assert.equal((await fetch(base+'/products?minPrice=100&maxPrice=50')).status,400);assert.equal((await fetch(base+'/products/nonexistent')).status,404);
    hiddenCat=await db.category.create({data:{slug:'hidden-'+tag,name:'Hidden',isActive:false}});
    hiddenProduct=await db.product.create({data:{slug:'hidden-product-'+tag,sku:'hidden-'+tag,name:'Hidden product',priceMinor:100,categoryId:hiddenCat.id,isActive:true}});
    const activeRoot=await db.category.findUnique({where:{slug:'water'}});
    privateProduct=await db.product.create({data:{slug:'private-product-'+tag,sku:'private-'+tag,name:'Inactive product',priceMinor:100,categoryId:activeRoot.id,isActive:false}});
    assert.equal((await fetch(base+'/products/'+hiddenProduct.slug)).status,404);assert.equal((await fetch(base+'/products/'+privateProduct.slug)).status,404);
    assert.equal((await fetch(base+'/products',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,404);
    await assert.rejects(db.product.update({where:{id:water.id},data:{minQuantity:0}}));
    await assert.rejects(db.product.update({where:{id:water.id},data:{oldPriceMinor:water.priceMinor}}));
    const block=await get('/products/aparan-water-05-block');
    assert.equal(block.price,1920);assert.equal(block.stock,22);assert.equal(block.minQty,1);assert.equal(block.quantityStep,1);assert.equal(block.packSize,12);
    assert.equal((await get('/products/aparan-water-033-block')).packSize,12);
    assert.equal((await get('/products/aparan-water-6l-block')).packSize,2);
    await assert.rejects(db.product.update({where:{id:water.id},data:{quantityStep:0}}));
    await assert.rejects(db.product.update({where:{id:water.id},data:{quantityStep:3}}));
    await assert.rejects(db.product.update({where:{id:water.id},data:{packSize:0}}));
    await db.product.update({where:{id:water.id},data:{minQuantity:6,quantityStep:3}});
    try {
      const updated=await get('/products/aparan-water-18-9');
      assert.equal(updated.minQty,6);assert.equal(updated.quantityStep,3);
      await seedCatalog(url);
      assert.equal((await get('/products/aparan-water-18-9')).quantityStep,3);
    } finally { await db.product.update({where:{id:water.id},data:{minQuantity:2,quantityStep:1}}); }
    // A rerun must preserve database edits rather than reset product values.
    await db.product.update({where:{id:water.id},data:{priceMinor:181000}});
    try{await seedCatalog(url);assert.equal((await get('/products/aparan-water-18-9')).price,1810);}finally{await db.product.update({where:{id:water.id},data:{priceMinor:water.priceMinor}});}
  }finally{
    await app.close();if(hiddenProduct)await db.product.delete({where:{id:hiddenProduct.id}});if(privateProduct)await db.product.delete({where:{id:privateProduct.id}});if(hiddenCat)await db.category.delete({where:{id:hiddenCat.id}});await db.$disconnect();
  }
});
