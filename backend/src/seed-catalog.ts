import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { readConfig } from './config';
import { createDatabaseClient } from './database';

type Fixture = { categories: { slug:string;name:string;short:string;icon:string;tone:string }[]; subcategories: { slug:string;name:string;parent:string }[]; products: { id:number;slug:string;name:string;category:string;subcategory:string;price:number;oldPrice?:number|null;badge?:string|null;stock:number;unit?:string;minQty?:number;quantityStep?:number;packSize?:number;description?:string;specs?:string[];visual?:string }[] };
export async function seedCatalog(connectionString: string) {
  const parsed = new URL(connectionString);
  if (!['localhost','127.0.0.1','[::1]'].includes(parsed.hostname) || !['/officestore_dev','/officestore_test'].includes(parsed.pathname)) throw new Error('Prototype catalog seed is restricted to local development/test databases');
  if (process.env.NODE_ENV === 'production') throw new Error('Prototype catalog seed is disabled in production');
  const fixture: Fixture = JSON.parse(await readFile(resolve(__dirname,'../prisma/fixtures/prototype-catalog.json'),'utf8'));
  const db = createDatabaseClient(connectionString);
  let created = 0;
  try {
    await db.$transaction(async tx=>{
      const ids = new Map<string,string>();
      for (const [index,c] of fixture.categories.entries()) {
        const result=await tx.category.upsert({where:{slug:c.slug},update:{},create:{slug:c.slug,name:c.name,shortName:c.short,icon:c.icon,tone:c.tone,sortOrder:index,isActive:true}});
        ids.set(c.slug,result.id);
      }
      for (const [index,c] of fixture.subcategories.entries()) {
        const parentId=ids.get(c.parent);if(!parentId)throw new Error('Unknown fixture parent category');
        const result=await tx.category.upsert({where:{slug:c.slug},update:{},create:{slug:c.slug,name:c.name,parentId,sortOrder:index,isActive:true}});
        ids.set(c.slug,result.id);
      }
      for (const [index,p] of fixture.products.entries()) {
        // Do not overwrite an existing product, including any later manual edits.
        if(await tx.product.findUnique({where:{slug:p.slug}}))continue;
        const categoryId=ids.get(p.subcategory)||ids.get(p.category);if(!categoryId)throw new Error('Unknown fixture category');
        await tx.product.create({data:{sku:`DEMO-OS-${String(p.id).padStart(4,'0')}`,legacyId:p.id,slug:p.slug,name:p.name,categoryId,description:p.description||'',priceMinor:Math.round(p.price*100),oldPriceMinor:p.oldPrice&&p.oldPrice>p.price?Math.round(p.oldPrice*100):null,minQuantity:p.minQty||1,quantityStep:p.quantityStep||1,packSize:p.packSize||1,unitLabel:p.unit||null,badge:p.badge||null,visualKey:p.visual||'stationery',specifications:p.specs||[],sortOrder:index,isFeatured:[1,11,5,14,15,7,9,18].includes(p.id),isDemo:true,isActive:true,inventory:{create:{onHand:p.stock}}}});
        created++;
      }
    },{timeout:30000});
    return {created,fixtureProducts:fixture.products.length,fixtureCategories:fixture.categories.length+fixture.subcategories.length};
  }finally{await db.$disconnect();}
}
if(require.main===module){
  const url=readConfig().databaseUrl;
  if(!url){console.error('DATABASE_URL is required');process.exitCode=1;}
  else seedCatalog(url).then(result=>console.log(`Prototype catalog: ${result.created} new products; ${result.fixtureProducts} fixture products, ${result.fixtureCategories} fixture categories. Existing records unchanged. NOT real inventory.`)).catch(()=>{console.error('Prototype catalog seed failed. Confirm local database and migrations; existing records have not been overwritten.');process.exitCode=1;});
}
