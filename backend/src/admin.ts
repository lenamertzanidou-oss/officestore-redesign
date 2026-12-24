import {BadRequestException,HttpException,Body,ConflictException,Controller,Get,Header,HttpCode,NotFoundException,Param,Patch,Post,Query,Req,Res,ServiceUnavailableException} from '@nestjs/common';
import {AdminAuth} from './admin-auth';
import {Request} from './auth';
import {badInput,record,text} from './auth-validation';
import {DatabaseService} from './database';
import {Prisma,OrderStatus} from './generated/prisma/client';
import {mediaPath} from './media';
import {stockContext} from './inventory-history';

const MAX=2147483647;
const fail=(code:string):never=>{throw new ConflictException({code});};
function integer(v:unknown,min=0,max=MAX){if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>max)badInput();return v;}
function boolean(v:unknown){if(typeof v!=='boolean')badInput();return v;}
function slug(v:unknown){const s=text(v,150);if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s))badInput();return s;}
function queryPage(v:unknown){if(v===undefined)return 1;const n=Number(v);if(typeof v!=='string'||!/^\d+$/.test(v)||!Number.isSafeInteger(n)||n<1||n>100000)badInput();return n;}
const statuses=['PENDING','CONFIRMED','PROCESSING','OUT_FOR_DELIVERY','DELIVERED','CANCELLED'] as const;
const steps:Partial<Record<OrderStatus,OrderStatus>>={PENDING:'CONFIRMED',CONFIRMED:'PROCESSING',PROCESSING:'OUT_FOR_DELIVERY',OUT_FOR_DELIVERY:'DELIVERED'};
const visuals=['water','coffee','tea','sweet','sugar','paper','stationery','notebook','household','cup','dispenser'];
function imageUrl(v:unknown){
  const s=text(v,2048);
  if(mediaPath.test(s))return s;
  if(/^\/assets\/[A-Za-z0-9_./-]+$/.test(s)&&!s.includes('..'))return s;
  try{const u=new URL(s);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href;}catch{}
  return badInput();
}
function dealDeadline(value:unknown):Date|null|undefined{
  if(value===undefined||value===null)return value;
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value))return badInput();
  const result=new Date(value);
  if(!Number.isFinite(result.getTime())||result.toISOString()!==value||result.getUTCFullYear()<2000||result.getUTCFullYear()>9999)return badInput();
  return result;
}
function productInput(body:unknown,create:boolean){
  const b=record(body,['sku','slug','name','categoryId','description','priceMinor','oldPriceMinor','limitedDealEndsAt','onHand','minQuantity','quantityStep','packSize','unitLabel','visualKey','images','specifications','badge','isActive','isFeatured','expectedUpdatedAt','expectedOnHand']);
  const priceMinor=integer(b.priceMinor),oldPriceMinor=b.oldPriceMinor===null?null:integer(b.oldPriceMinor);
  const limitedDealEndsAt=dealDeadline(b.limitedDealEndsAt);
  if(limitedDealEndsAt&&oldPriceMinor===null)badInput();
  const minQuantity=integer(b.minQuantity,1),quantityStep=integer(b.quantityStep,1),packSize=integer(b.packSize,1);
  if((oldPriceMinor!==null&&oldPriceMinor<=priceMinor)||minQuantity%quantityStep!==0)badInput();
  const visualKey=text(b.visualKey,30);if(!visuals.includes(visualKey))badInput();
  if(!Array.isArray(b.images)||b.images.length>8||!Array.isArray(b.specifications)||b.specifications.length>20)badInput();
  const images=b.images.map((i,position)=>{const row=record(i,['url','alt']);return {url:imageUrl(row.url),alt:text(row.alt,200,false)||null,position};});
  const sku=text(b.sku,100);if(!/^[A-Za-z0-9_.-]+$/.test(sku))badInput();
  const data={sku,slug:slug(b.slug),name:text(b.name,200),categoryId:text(b.categoryId,100),description:text(b.description,4000,false,true)||null,priceMinor,oldPriceMinor,...(limitedDealEndsAt===undefined?{}:{limitedDealEndsAt}),minQuantity,quantityStep,packSize,unitLabel:text(b.unitLabel,100,false)||null,visualKey,badge:text(b.badge,50,false)||null,specifications:b.specifications.map(s=>text(s,200)),isActive:boolean(b.isActive),isFeatured:boolean(b.isFeatured)};
  return {data,images,onHand:integer(b.onHand),expectedUpdatedAt:create?null:text(b.expectedUpdatedAt,40),expectedOnHand:create?null:integer(b.expectedOnHand)};
}
const productInclude={category:{select:{id:true,name:true,slug:true}},inventory:{select:{onHand:true,reserved:true}},images:{orderBy:{position:'asc' as const},select:{url:true,alt:true}}} as const;
const orderInclude={lines:true,payments:{select:{id:true,status:true,method:true,amountMinor:true}}} as const;
type AdminOrder=Prisma.OrderGetPayload<{include:typeof orderInclude}>;
function orderView(o:AdminOrder){
  return {id:o.id,orderNumber:o.orderNumber,customerType:o.customerType,contact:o.contactSnapshot,address:o.deliveryAddress,deliveryDate:o.deliveryDate?.toISOString().slice(0,10)||null,status:o.status,source:o.source,isDemo:o.isDemo,paymentMethod:o.paymentMethod,paymentStatus:o.payments[0]?.status||null,subtotalMinor:o.subtotalMinor,deliveryMinor:o.deliveryMinor,totalMinor:o.totalMinor,createdAt:o.createdAt.toISOString(),updatedAt:o.updatedAt.toISOString(),
    manageable:o.source==='STOREFRONT'&&!!o.requestHash&&o.payments.length===1&&['CASH','BANK_TRANSFER'].includes(o.paymentMethod),
    lines:o.lines.map(l=>({id:l.id,sku:l.skuSnapshot,name:l.nameSnapshot,quantity:l.quantity,packSize:l.packSizeSnapshot,unit:l.unitLabelSnapshot,unitPriceMinor:l.unitPriceMinor,lineTotalMinor:l.lineTotalMinor}))};
}
export class AdminService{
  constructor(private readonly database:DatabaseService){}
  private db(){if(!this.database.client)throw new ServiceUnavailableException({code:'DATABASE_UNAVAILABLE'});return this.database.client;}
  private async tx<T>(fn:(tx:Prisma.TransactionClient)=>Promise<T>):Promise<T>{
    for(let attempt=0;;attempt++){
      try{return await this.db().$transaction(fn,{isolationLevel:'Serializable',timeout:10000});}
      catch(e){
        if(!(e instanceof Prisma.PrismaClientKnownRequestError))throw e;
        if(e.code==='P2002')fail('DUPLICATE_CODE');
        const meta=e.meta as {code?:string;driverAdapterError?:{cause?:{originalCode?:string}}}|undefined;
        if(!(e.code==='P2034'||(e.code==='P2010'&&['40001','40P01'].includes(meta?.code||meta?.driverAdapterError?.cause?.originalCode||''))))throw e;
        if(attempt>=3)throw new ServiceUnavailableException({code:'ADMIN_RETRY'});
        await new Promise(resolve=>setTimeout(resolve,20*(attempt+1)));
      }
    }
  }
  private audit(tx:Prisma.TransactionClient,actorId:string,action:string,targetId:string,details:Prisma.InputJsonValue){
    return tx.adminAudit.create({data:{actorId,action,targetId,details}});
  }
  async dashboard(){
    const db=this.db();
    const [products,active,orders,pending,customers,inventory,recent]=await db.$transaction([
      db.product.count(),db.product.count({where:{isActive:true}}),db.order.count(),db.order.count({where:{status:'PENDING'}}),db.user.count({where:{role:'CUSTOMER',isActive:true}}),
      db.$queryRaw<Array<{low:number}>>`SELECT count(*)::int AS low FROM "products" p LEFT JOIN "inventory" i ON i."productId"=p.id WHERE p."isActive" AND COALESCE(i."onHand"-i.reserved,0)<p."minQuantity"`,
      db.order.findMany({take:5,orderBy:[{createdAt:'desc'},{id:'desc'}],include:orderInclude})
    ],{isolationLevel:'RepeatableRead'});
    return {products,active,orders,pending,customers,lowStock:inventory[0]?.low||0,recent:recent.map(orderView)};
  }
  async categories(){return this.db().category.findMany({orderBy:[{sortOrder:'asc'},{name:'asc'}],select:{id:true,name:true,slug:true,parentId:true,isActive:true,updatedAt:true}});}
  async createCategory(actor:string,body:unknown){
    const b=record(body,['slug','name','parentId']);const data={slug:slug(b.slug),name:text(b.name,150),parentId:b.parentId===null?null:text(b.parentId,100),isActive:true};
    return this.tx(async tx=>{
      if(data.parentId&&!await tx.category.findFirst({where:{id:data.parentId,isActive:true}}))fail('CATEGORY_UNAVAILABLE');
      const c=await tx.category.create({data});await this.audit(tx,actor,'CATEGORY_CREATED',c.id,{slug:c.slug});return c;
    });
  }
  async updateCategory(actor:string,id:string,body:unknown){
    const b=record(body,['name','parentId','isActive','expectedUpdatedAt']);
    const name=text(b.name,150),parentId=b.parentId===null?null:text(b.parentId,100),isActive=boolean(b.isActive),expected=text(b.expectedUpdatedAt,40);
    return this.tx(async tx=>{
      const rows=await tx.category.findMany({select:{id:true,parentId:true,isActive:true,name:true,slug:true,updatedAt:true}}),map=new Map(rows.map(c=>[c.id,c]));
      const current=map.get(id);if(!current)throw new NotFoundException({code:'CATEGORY_UNAVAILABLE'});
      if(current.updatedAt.toISOString()!==expected)fail('STALE_EDIT');
      const seen=new Set([id]);let next=parentId;
      while(next){if(seen.has(next))fail('CATEGORY_CYCLE');seen.add(next);const parent=map.get(next);if(!parent||!parent.isActive)fail('CATEGORY_UNAVAILABLE');next=parent!.parentId;}
      const c=await tx.category.update({where:{id},data:{name,parentId,isActive,...(name!==current.name?{shortName:null}:{}),updatedAt:new Date(Math.max(Date.now(),current.updatedAt.getTime()+1))}});
      await this.audit(tx,actor,'CATEGORY_UPDATED',id,{slug:c.slug,active:c.isActive,parentId:c.parentId});return c;
    });
  }
  async products(q:Record<string,unknown>){
    record(q,['q','category','active','page']);const page=queryPage(q.page),match=text(q.q,150,false),category=text(q.category,100,false),active=text(q.active,10,false);
    if(active&&!['true','false'].includes(active))badInput();
    const where:Prisma.ProductWhereInput={...(match?{OR:['name','sku','slug'].map(key=>({[key]:{contains:match,mode:'insensitive'}}))}:{}),...(category?{categoryId:category}:{}),...(active?{isActive:active==='true'}:{})};
    const [total,items]=await this.db().$transaction([this.db().product.count({where}),this.db().product.findMany({where,orderBy:[{sortOrder:'asc'},{name:'asc'},{id:'asc'}],skip:(page-1)*30,take:30,include:productInclude})],{isolationLevel:'RepeatableRead'});
    return {total,items,page,pageSize:30};
  }
  async saveProduct(actor:string,body:unknown,id?:string){
    return this.tx(tx=>this.saveProductTx(tx,actor,body,id,'PRODUCT_EDIT'));
  }
  private async saveProductTx(tx:Prisma.TransactionClient,actor:string,body:unknown,id:string|undefined,reason:string){
      const {data,images,onHand,expectedUpdatedAt,expectedOnHand}=productInput(body,!id);
      const imageIds=Array.from(new Set(images.filter(i=>mediaPath.test(i.url)).map(i=>i.url.split('/').pop()!)));
      if(imageIds.length&&await tx.catalogMedia.count({where:{id:{in:imageIds}}})!==imageIds.length)fail('IMAGE_NOT_FOUND');
      await stockContext(tx,reason,data.sku,actor);
      const categories=await tx.category.findMany({select:{id:true,parentId:true,isActive:true}}),map=new Map(categories.map(c=>[c.id,c]));
      let c=map.get(data.categoryId); if(!c)fail('CATEGORY_UNAVAILABLE');
      if(data.isActive){const seen=new Set<string>();while(c){if(!c.isActive||seen.has(c.id))fail('CATEGORY_UNAVAILABLE');seen.add(c.id);if(!c.parentId)break;c=map.get(c.parentId);if(!c)fail('CATEGORY_UNAVAILABLE');}}
      if(!id){
        const p=await tx.product.create({data:{...data,isDemo:true,images:{create:images},inventory:{create:{onHand}}},include:productInclude});
        await this.audit(tx,actor,'PRODUCT_CREATED',p.id,{sku:p.sku,onHand,priceMinor:p.priceMinor});return p;
      }
      const prior=await tx.product.findUnique({where:{id},include:productInclude});if(!prior)throw new NotFoundException({code:'PRODUCT_NOT_FOUND'});
      if(prior.updatedAt.toISOString()!==expectedUpdatedAt||(prior.inventory?.onHand||0)!==expectedOnHand)fail('STALE_EDIT');
      // Preserve existing product URLs and SKU identity (including delivery-rule SKU).
      if(prior.sku!==data.sku||prior.slug!==data.slug)fail('IMMUTABLE_PRODUCT_CODE');
      if(onHand<(prior.inventory?.reserved||0))fail('STOCK_BELOW_RESERVED');
      const p=await tx.product.update({where:{id},data:{...data,images:{deleteMany:{},create:images},inventory:{upsert:{create:{onHand},update:{onHand}}}},include:productInclude});
      await this.audit(tx,actor,'PRODUCT_UPDATED',id,{sku:p.sku,previousPriceMinor:prior.priceMinor,priceMinor:p.priceMinor,previousOnHand:prior.inventory?.onHand||0,onHand,active:p.isActive,minQuantity:p.minQuantity,quantityStep:p.quantityStep,packSize:p.packSize});return p;
  }
  async exportProducts(){
    const items=await this.db().product.findMany({orderBy:[{sku:'asc'}],take:2001,include:productInclude});
    if(items.length>2000)throw new BadRequestException({code:'EXPORT_TOO_LARGE'});
    return {items};
  }
  async importProducts(actor:string,body:unknown){
    const input=record(body,['rows','preview']);const preview=boolean(input.preview);
    if(!Array.isArray(input.rows)||input.rows.length<1||input.rows.length>100)badInput();
    const rows=input.rows as unknown[];
    // Preview runs the same transaction and explicitly rolls it back; no rows/audits/movements persist.
    class PreviewRollback extends Error{constructor(readonly result:unknown){super('preview rollback');}}
    try{return await this.tx(async tx=>{
      const seen=new Set<string>(),results=[];
      for(const [index,raw] of rows.entries()){
        try{
          const row=record(raw,['mode','categorySlug','product']);
          if(row.mode!=='create'&&row.mode!=='update')badInput();
          const category=await tx.category.findUnique({where:{slug:slug(row.categorySlug)},select:{id:true}});
          if(!category)fail('CATEGORY_UNAVAILABLE');
          const product=record(row.product,['sku','slug','name','description','priceMinor','oldPriceMinor','onHand','minQuantity','quantityStep','packSize','unitLabel','visualKey','images','specifications','badge','isActive','isFeatured','expectedUpdatedAt','expectedOnHand']);
          const sku=text(product.sku,100);if(seen.has(sku))fail('DUPLICATE_CODE');seen.add(sku);
          const existing=await tx.product.findUnique({where:{sku},select:{id:true}});
          if((row.mode==='create'&&existing)||(row.mode==='update'&&!existing))fail('STALE_EDIT');
          const p=await this.saveProductTx(tx,actor,{...product,categoryId:category!.id},existing?.id,'PRODUCT_IMPORT');
          results.push({row:index+2,sku:p.sku,action:row.mode});
        }catch(e){
          if(e instanceof HttpException){const response=e.getResponse() as {code?:string};throw new BadRequestException({code:'IMPORT_ROW_FAILED',row:index+2,reason:response.code||'INVALID_INPUT'});}
          if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')throw new BadRequestException({code:'IMPORT_ROW_FAILED',row:index+2,reason:'DUPLICATE_CODE'});
          throw e;
        }
      }
      const result={preview,items:results};if(preview)throw new PreviewRollback(result);return result;
    });}catch(e){if(e instanceof PreviewRollback)return e.result;throw e;}
  }
  async inventoryHistory(q:Record<string,unknown>){
    record(q,['q','page']);const page=queryPage(q.page),match=text(q.q,150,false);
    const where:Prisma.InventoryMovementWhereInput=match?{OR:[{sku:{contains:match,mode:'insensitive'}},{name:{contains:match,mode:'insensitive'}}]}:{};
    const [total,items]=await this.db().$transaction([this.db().inventoryMovement.count({where}),this.db().inventoryMovement.findMany({where,orderBy:{id:'desc'},skip:(page-1)*30,take:30})],{isolationLevel:'RepeatableRead'});
    return {total,items:items.map(i=>({...i,id:i.id.toString()})),page,pageSize:30};
  }
  async orders(q:Record<string,unknown>){
    record(q,['q','status','page']);const page=queryPage(q.page),match=text(q.q,100,false),status=text(q.status,30,false);
    if(status&&!statuses.includes(status as OrderStatus))badInput();
    const where:Prisma.OrderWhereInput={...(match?{orderNumber:{contains:match,mode:'insensitive'}}:{}),...(status?{status:status as OrderStatus}:{})};
    const [total,rows]=await this.db().$transaction([this.db().order.count({where}),this.db().order.findMany({where,orderBy:[{createdAt:'desc'},{id:'desc'}],skip:(page-1)*30,take:30,include:orderInclude})],{isolationLevel:'RepeatableRead'});
    return {total,items:rows.map(orderView),page,pageSize:30};
  }
  async changeOrder(actor:string,id:string,body:unknown){
    const b=record(body,['action','expectedUpdatedAt']);const action=text(b.action,30),expected=text(b.expectedUpdatedAt,40);
    if(action!=='advance'&&action!=='cancel'&&action!=='paid')badInput();
    return this.tx(async tx=>{
      const o=await tx.order.findUnique({where:{id},include:orderInclude});
      if(!o)throw new NotFoundException({code:'ORDER_NOT_FOUND'});
      if(o.updatedAt.toISOString()!==expected)fail('STALE_EDIT');
      if(!orderView(o).manageable)fail('ORDER_NOT_MANAGEABLE');
      const payment=o.payments[0];let next=o.status;
      if(action==='paid'){
        if(!['CONFIRMED','PROCESSING','OUT_FOR_DELIVERY','DELIVERED'].includes(o.status)||payment.status!=='PENDING')fail('ORDER_TRANSITION_REJECTED');
        await tx.payment.update({where:{id:payment.id},data:{status:'PAID'}});
      }else{
        if(action==='advance'){const target=steps[o.status];if(!target)fail('ORDER_TRANSITION_REJECTED');next=target!;}
        else {if(!['PENDING','CONFIRMED','PROCESSING'].includes(o.status)||payment.status!=='PENDING')fail('ORDER_TRANSITION_REJECTED');next='CANCELLED';}
        if(next==='CANCELLED'||next==='DELIVERED'){
          await stockContext(tx,next==='DELIVERED'?'ORDER_DELIVERED':'ORDER_CANCELLED',o.orderNumber,actor);
          for(const l of [...o.lines].sort((a,b)=>(a.productId||'').localeCompare(b.productId||''))){
            if(!l.productId)fail('ORDER_STOCK_CONFLICT');
            const n=next==='DELIVERED'?await tx.$executeRaw`UPDATE "inventory" SET "reserved"="reserved"-${l.quantity},"onHand"="onHand"-${l.quantity},"updatedAt"=now() WHERE "productId"=${l.productId} AND "reserved">=${l.quantity} AND "onHand">=${l.quantity}`:await tx.$executeRaw`UPDATE "inventory" SET "reserved"="reserved"-${l.quantity},"updatedAt"=now() WHERE "productId"=${l.productId} AND "reserved">=${l.quantity}`;
            if(n!==1)fail('ORDER_STOCK_CONFLICT');
          }
          if(next==='CANCELLED')await tx.payment.update({where:{id:payment.id},data:{status:'CANCELLED'}});
        }
      }
      const updated=await tx.order.update({where:{id},data:{status:next,updatedAt:new Date(Math.max(Date.now(),o.updatedAt.getTime()+1))},include:orderInclude});
      await this.audit(tx,actor,'ORDER_'+action.toUpperCase(),id,{before:o.status,after:updated.status,paymentBefore:payment.status,paymentAfter:updated.payments[0].status});return orderView(updated);
    });
  }
  async auditLog(){
    return this.db().adminAudit.findMany({take:100,orderBy:[{createdAt:'desc'},{id:'desc'}],select:{id:true,action:true,targetId:true,details:true,createdAt:true,actor:{select:{email:true}}}});
  }
}
type Response={setHeader(name:string,value:string):void};
@Controller('admin')
export class AdminController{
  constructor(private readonly admin:AdminService,private readonly auth:AdminAuth){}
  @Header('Cache-Control','no-store') @Post('login') @HttpCode(200) login(@Req() req:Request,@Res({passthrough:true}) res:Response,@Body() body:unknown){return this.auth.login(req,res,body);}
  @Header('Cache-Control','no-store') @Post('logout') @HttpCode(200) logout(@Req() req:Request,@Res({passthrough:true}) res:Response){return this.auth.logout(req,res);}
  @Header('Cache-Control','no-store') @Get('me') me(@Req() req:Request){return this.auth.me(req);}
  @Header('Cache-Control','no-store') @Get('dashboard') async dashboard(@Req() req:Request){await this.auth.me(req);return this.admin.dashboard();}
  @Header('Cache-Control','no-store') @Get('categories') async categories(@Req() req:Request){await this.auth.me(req);return this.admin.categories();}
  @Header('Cache-Control','no-store') @Post('categories') async createCategory(@Req() req:Request,@Body() body:unknown){this.auth.protect(req);return this.admin.createCategory((await this.auth.me(req)).id,body);}
  @Header('Cache-Control','no-store') @Get('products') async products(@Req() req:Request,@Query() query:Record<string,unknown>){await this.auth.me(req);return this.admin.products(query);}
  @Header('Cache-Control','no-store') @Post('products') async createProduct(@Req() req:Request,@Body() body:unknown){this.auth.protect(req);return this.admin.saveProduct((await this.auth.me(req)).id,body);}
  @Header('Cache-Control','no-store') @Patch('products/:id') async updateProduct(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){this.auth.protect(req);return this.admin.saveProduct((await this.auth.me(req)).id,body,id);}
  @Header('Cache-Control','no-store') @Patch('categories/:id') async updateCategory(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){this.auth.protect(req);return this.admin.updateCategory((await this.auth.me(req)).id,id,body);}
  @Header('Cache-Control','no-store') @Get('products/export') async exportProducts(@Req() req:Request){await this.auth.me(req);return this.admin.exportProducts();}
  @Header('Cache-Control','no-store') @Post('products/import') @HttpCode(200) async importProducts(@Req() req:Request,@Body() body:unknown){this.auth.protect(req);return this.admin.importProducts((await this.auth.me(req)).id,body);}
  @Header('Cache-Control','no-store') @Get('inventory-history') async inventoryHistory(@Req() req:Request,@Query() query:Record<string,unknown>){await this.auth.me(req);return this.admin.inventoryHistory(query);}
  @Header('Cache-Control','no-store') @Get('orders') async orders(@Req() req:Request,@Query() query:Record<string,unknown>){await this.auth.me(req);return this.admin.orders(query);}
  @Header('Cache-Control','no-store') @Post('orders/:id/action') @HttpCode(200) async action(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){this.auth.protect(req);return this.admin.changeOrder((await this.auth.me(req)).id,id,body);}
  @Header('Cache-Control','no-store') @Get('audit') async audit(@Req() req:Request){await this.auth.me(req);return this.admin.auditLog();}
}
