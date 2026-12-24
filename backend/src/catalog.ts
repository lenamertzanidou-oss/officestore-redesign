import { BadRequestException, Controller, Get, Header, NotFoundException, Param, Query, ServiceUnavailableException } from '@nestjs/common';
import { DatabaseService } from './database';
import { mediaPath } from './media';

const MAX_ROWS=2000;
const VISUALS=new Set(['water','coffee','tea','sweet','sugar','paper','stationery','notebook','household','cup','dispenser']);
const TONES=new Set(['blue','aqua','violet','amber','green','rose','indigo','mint','orange']);
function imageUrl(value:string): string|null {
  if(mediaPath.test(value))return value;
  if(/^\/assets\/[A-Za-z0-9_./%-]+$/.test(value)&&!value.includes('..')&&!value.includes('%'))return value;
  try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;}catch{return null;}
}
function badQuery():never{throw new BadRequestException({code:'INVALID_CATALOG_QUERY'});}
function optionalText(value:unknown,max:number):string|undefined{if(value===undefined)return;if(typeof value!=='string'||value.length>max)badQuery();return value.trim();}
function int(value:unknown,fallback:number,max:number){if(value===undefined)return fallback;if(typeof value!=='string'||!/^\d+$/.test(value))badQuery();const n=Number(value);if(!Number.isSafeInteger(n)||n<1||n>max)badQuery();return n;}
function price(value:unknown,fallback:number){if(value===undefined)return fallback;if(typeof value!=='string'||!/^\d+(\.\d{1,2})?$/.test(value))badQuery();const n=Number(value);if(!Number.isFinite(n)||n>21474836.47)badQuery();return n;}
function parseQuery(query:Record<string,unknown>){
  const allowed=['q','category','sort','minPrice','maxPrice','inStock','page','limit'];if(Object.keys(query).some(k=>!allowed.includes(k)))badQuery();
  const q=optionalText(query.q,150)?.toLocaleLowerCase('hy-AM');const category=optionalText(query.category,150);
  const sort=optionalText(query.sort,20)||'featured';if(!['featured','new','price-asc','price-desc'].includes(sort))badQuery();
  const minPrice=price(query.minPrice,0),maxPrice=price(query.maxPrice,21474836.47);if(minPrice>maxPrice)badQuery();
  const stock=optionalText(query.inStock,5);if(stock!==undefined&&stock!=='true'&&stock!=='false')badQuery();
  return {q,category,sort,minPrice,maxPrice,inStock:stock==='true',page:int(query.page,1,100000),limit:int(query.limit,24,100)};
}
export class CatalogService {
  constructor(private readonly database:DatabaseService){}
  async snapshot(){
    const db=this.database.client;if(!db)throw new ServiceUnavailableException({code:'DATABASE_UNAVAILABLE'});
    const [categories,rows]=await db.$transaction([
      db.category.findMany({where:{isActive:true},orderBy:[{sortOrder:'asc'},{slug:'asc'}],take:MAX_ROWS+1,select:{id:true,slug:true,name:true,parentId:true,shortName:true,icon:true,tone:true}}),
      db.product.findMany({where:{isActive:true},orderBy:[{sortOrder:'asc'},{slug:'asc'}],take:MAX_ROWS+1,select:{id:true,legacyId:true,sku:true,slug:true,name:true,description:true,priceMinor:true,oldPriceMinor:true,limitedDealEndsAt:true,categoryId:true,minQuantity:true,quantityStep:true,packSize:true,unitLabel:true,badge:true,visualKey:true,specifications:true,isFeatured:true,isDemo:true,createdAt:true,inventory:{select:{onHand:true,reserved:true}},images:{orderBy:{position:'asc'},select:{url:true,alt:true}}}})
    ],{isolationLevel:'RepeatableRead'});
    if(categories.length>MAX_ROWS||rows.length>MAX_ROWS)throw new ServiceUnavailableException({code:'CATALOG_TOO_LARGE'});
    const map=new Map(categories.map(c=>[c.id,c]));
    const path=(id:string)=>{const nodes:typeof categories=[];const seen=new Set<string>();let current=map.get(id);while(current){if(seen.has(current.id))return [];seen.add(current.id);nodes.unshift(current);if(current.parentId===null)return nodes;current=map.get(current.parentId);}return [];};
    const activeCategories=categories.filter(c=>path(c.id).length>0);
    const counts=new Map<string,number>();
    const products=rows.flatMap(p=>{
      const chain=path(p.categoryId);if(!chain.length)return [];
      chain.forEach(c=>counts.set(c.id,(counts.get(c.id)||0)+1));
      const images=p.images.flatMap(i=>{const url=imageUrl(i.url);return url?[{url,alt:i.alt||p.name}]:[];});
      const stock=Math.max(0,(p.inventory?.onHand||0)-(p.inventory?.reserved||0));
      return [{id:p.legacyId??p.id,sku:p.sku,slug:p.slug,name:p.name,description:p.description||'',category:chain[0].slug,subcategory:chain[chain.length-1].slug,categoryPath:chain.map(c=>c.slug),price:p.priceMinor/100,oldPrice:p.oldPriceMinor===null?null:p.oldPriceMinor/100,limitedDealEndsAt:p.limitedDealEndsAt?.toISOString()??null,stock,minQty:p.minQuantity,quantityStep:p.quantityStep,packSize:p.packSize,unit:p.unitLabel||'',badge:p.badge,visual:VISUALS.has(p.visualKey)?p.visualKey:'stationery',specs:p.specifications,images,featured:p.isFeatured,isDemo:p.isDemo,createdAt:p.createdAt.toISOString()}];
    });
    const publicCategories=activeCategories.map(c=>({slug:c.slug,name:c.name,short:c.shortName||c.name,icon:c.icon||'▦',tone:c.tone&&TONES.has(c.tone)?c.tone:'blue',count:counts.get(c.id)||0,parent:c.parentId?map.get(c.parentId)!.slug:null}));
    return {mode:products.some(p=>p.isDemo)?'demo':products.length?'database':'empty',categories:publicCategories.filter(c=>c.parent===null),subcategories:publicCategories.filter(c=>c.parent!==null),products};
  }
  async list(query:Record<string,unknown>){
    const options=parseQuery(query);const snapshot=await this.snapshot();
    let items=snapshot.products.filter(p=>(!options.category||p.categoryPath.includes(options.category))&&p.price>=options.minPrice&&p.price<=options.maxPrice&&(!options.inStock||p.stock>=p.minQty)&&(!options.q||`${p.name} ${p.sku} ${p.description}`.toLocaleLowerCase('hy-AM').includes(options.q)));
    if(options.sort==='price-asc')items.sort((a,b)=>a.price-b.price||a.slug.localeCompare(b.slug));
    if(options.sort==='price-desc')items.sort((a,b)=>b.price-a.price||a.slug.localeCompare(b.slug));
    if(options.sort==='new')items.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||a.slug.localeCompare(b.slug));
    if(options.sort==='featured')items.sort((a,b)=>Number(b.featured)-Number(a.featured));
    const total=items.length;return {mode:snapshot.mode,items:items.slice((options.page-1)*options.limit,options.page*options.limit),total,page:options.page,limit:options.limit};
  }
  async product(slug:string){const item=(await this.snapshot()).products.find(p=>p.slug===slug);if(!item)throw new NotFoundException({code:'PRODUCT_NOT_FOUND'});return item;}
  async categories(){const {categories,subcategories,mode}=await this.snapshot();return {categories,subcategories,mode};}
}
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog:CatalogService){}
  @Get() @Header('Cache-Control','no-store') snapshot(){return this.catalog.snapshot();}
  @Get('categories') @Header('Cache-Control','no-store') categories(){return this.catalog.categories();}
  @Get('products') @Header('Cache-Control','no-store') list(@Query() query:Record<string,unknown>){return this.catalog.list(query);}
  @Get('products/:slug') @Header('Cache-Control','no-store') product(@Param('slug') slug:string){return this.catalog.product(slug);}
}
