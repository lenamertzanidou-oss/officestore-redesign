import { Body, ConflictException, Controller, Get, Header, HttpCode, NotFoundException, Param, Post, Req, ServiceUnavailableException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { CustomerAuth, Request } from './auth';
import { badInput, record, text, email } from './auth-validation';
import { DatabaseService } from './database';
import { Prisma } from './generated/prisma/client';
import {stockContext} from './inventory-history';

const MAX_MONEY = 2147483647;
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const conflict = (code: string): never => { throw new ConflictException({code}); };
function integer(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) badInput();
  return value;
}
export function deliveryDateAllowed(date: string, now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Yerevan',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
  const earliest = new Date(Date.UTC(+parts.year,+parts.month-1,+parts.day));
  let days = earliest.getUTCDay() === 0 ? 1 : +parts.hour >= 18 ? 2 : 1;
  while (days) {earliest.setUTCDate(earliest.getUTCDate()+1);if(earliest.getUTCDay()!==0)days--;}
  const requested = new Date(date+'T00:00:00Z');
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(+requested) && requested.toISOString().slice(0,10)===date &&
    requested >= earliest && requested.getUTCFullYear()===earliest.getUTCFullYear() && requested.getUTCMonth()===earliest.getUTCMonth() && requested.getUTCDay()!==0;
}
function input(body: unknown) {
  const b=record(body,['customerId','idempotencyKey','firstName','lastName','phone','email','address','city','deliveryNotes','deliveryDate','paymentMethod','expectedTotalMinor','lines']);
  // Customer ID is only a session consistency guard, never an authorization source.
  const customerId=b.customerId===null?null:text(b.customerId,100);
  const key=text(b.idempotencyKey,36);
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key))badInput();
  const phone=text(b.phone,40), digits=phone.replace(/\D/g,'').length;
  if(!/^[+\d() .-]+$/.test(phone)||digits<7||digits>15)badInput();
  if(b.paymentMethod!=='cash'&&b.paymentMethod!=='bank')badInput();
  const paymentMethod=b.paymentMethod==='cash'?'CASH':'BANK_TRANSFER';
  if(!Array.isArray(b.lines)||!b.lines.length||b.lines.length>100)badInput();
  const lines=b.lines.map(l=>{
    const row=record(l,['id','quantity','expectedUnitPriceMinor','expectedPackSize']);
    const id=typeof row.id==='number'?integer(row.id,1,2147483647):text(row.id,100);
    return {id,quantity:integer(row.quantity,1,100000),expectedUnitPriceMinor:integer(row.expectedUnitPriceMinor,0,MAX_MONEY),expectedPackSize:integer(row.expectedPackSize,1,MAX_MONEY)};
  }).sort((a,b)=>String(a.id).localeCompare(String(b.id)));
  if(new Set(lines.map(l=>String(l.id))).size!==lines.length)badInput();
  return {customerId,key,contact:{firstName:text(b.firstName,100),lastName:text(b.lastName,100),phone,email:b.email?email(b.email):''},
    address:{city:text(b.city,100),street:text(b.address,500),notes:text(b.deliveryNotes,500,false,true)},
    deliveryDate:text(b.deliveryDate,10),paymentMethod,expectedTotalMinor:integer(b.expectedTotalMinor,0,MAX_MONEY),lines} as const;
}
const include = {lines:true,payments:{select:{status:true,method:true}}} as const;
type SavedOrder=Prisma.OrderGetPayload<{include:typeof include}>;
function summary(o: SavedOrder) {
  return {id:o.id,orderNumber:o.orderNumber,status:o.status,createdAt:o.createdAt.toISOString(),deliveryDate:o.deliveryDate?.toISOString().slice(0,10)||null,isDemo:o.isDemo,
    paymentMethod:o.paymentMethod,paymentStatus:o.payments[0]?.status||null,subtotalMinor:o.subtotalMinor,deliveryMinor:o.deliveryMinor,totalMinor:o.totalMinor,
    lines:o.lines.map(l=>({id:l.id,name:l.nameSnapshot,sku:l.skuSnapshot,quantity:l.quantity,packSize:l.packSizeSnapshot,unit:l.unitLabelSnapshot,unitPriceMinor:l.unitPriceMinor,lineTotalMinor:l.lineTotalMinor}))};
}
export class OrderService {
  constructor(private readonly database:DatabaseService){}
  private db(){if(!this.database.client)throw new ServiceUnavailableException({code:'DATABASE_UNAVAILABLE'});return this.database.client;}
  private async transaction<T>(fn:(tx:Prisma.TransactionClient)=>Promise<T>):Promise<T>{
    for(let attempt=0;;attempt++){
      try{return await this.db().$transaction(fn,{isolationLevel:'Serializable',timeout:10000});}
      catch(e){
        const meta=e instanceof Prisma.PrismaClientKnownRequestError?e.meta as {code?:string;driverAdapterError?:{cause?:{originalCode?:string}}}|undefined:undefined;
        const retryable=e instanceof Prisma.PrismaClientKnownRequestError&&(['P2034','P2002'].includes(e.code)||(e.code==='P2010'&&['40001','40P01'].includes(meta?.code||meta?.driverAdapterError?.cause?.originalCode||'')));
        if(!retryable)throw e;
        if(attempt>=3)throw new ServiceUnavailableException({code:'ORDER_RETRY'});
        await new Promise(resolve=>setTimeout(resolve,20*(attempt+1)));
      }
    }
  }
  async create(body:unknown,userId:string|null){
    const {key,customerId,...data}=input(body);
    if(customerId!==userId)conflict('SESSION_CHANGED');
    const idempotencyKey=hash((userId||'guest')+':'+key),requestHash=hash(JSON.stringify(data));
    return this.transaction(async tx=>{
      const existing=await tx.order.findUnique({where:{idempotencyKey},include});
      if(existing){if(existing.requestHash!==requestHash)conflict('ORDER_KEY_REUSED');return summary(existing);}
      if(!deliveryDateAllowed(data.deliveryDate))conflict('DELIVERY_DATE_CHANGED');
      const profile=userId?await tx.userProfile.findUnique({where:{userId}}):null;
      if(userId&&!profile)conflict('SESSION_CHANGED');
      const categories=new Map((await tx.category.findMany({where:{isActive:true},select:{id:true,parentId:true}})).map(c=>[c.id,c]));
      const categoryActive=(id:string)=>{const seen=new Set<string>();let node=categories.get(id);while(node){if(seen.has(node.id))return false;seen.add(node.id);if(!node.parentId)return true;node=categories.get(node.parentId);}return false;};
      const rows=await tx.product.findMany({where:{isActive:true,OR:[{legacyId:{in:data.lines.flatMap(l=>typeof l.id==='number'?[l.id]:[])}},{id:{in:data.lines.flatMap(l=>typeof l.id==='string'?[l.id]:[])}}]}});
      let subtotalMinor=0,free=false,isDemo=false;
      const ids=new Set<string>();
      const lines=data.lines.map(l=>{
        const p=rows.find(p=>typeof l.id==='number'?p.legacyId===l.id:p.id===l.id);
        if(!p||!categoryActive(p.categoryId))return conflict('PRODUCT_UNAVAILABLE');
        if(ids.has(p.id))badInput();ids.add(p.id);
        if(l.quantity<p.minQuantity||(l.quantity-p.minQuantity)%p.quantityStep!==0)conflict('INVALID_QUANTITY');
        if(p.priceMinor!==l.expectedUnitPriceMinor||p.packSize!==l.expectedPackSize)conflict('PRICE_CHANGED');
        const amount=p.priceMinor*l.quantity;
        subtotalMinor+=amount;if(subtotalMinor>MAX_MONEY)badInput();
        free ||= p.slug==='aparan-water-18-9';isDemo ||= p.isDemo;
        return {productId:p.id,skuSnapshot:p.sku,nameSnapshot:p.name,quantity:l.quantity,unitPriceMinor:p.priceMinor,lineTotalMinor:amount,packSizeSnapshot:p.packSize,unitLabelSnapshot:p.unitLabel};
      }).sort((a,b)=>a.productId.localeCompare(b.productId));
      const deliveryMinor=free?0:60000,totalMinor=subtotalMinor+deliveryMinor;
      if(totalMinor>MAX_MONEY)badInput();
      if(totalMinor!==data.expectedTotalMinor)conflict('PRICE_CHANGED');
      const orderNumber='OS-'+randomBytes(8).toString('hex').toUpperCase();
      await stockContext(tx,'ORDER_RESERVED',orderNumber);
      for(const l of lines){
        const updated=await tx.$executeRaw`UPDATE "inventory" SET "reserved"="reserved"+${l.quantity},"updatedAt"=now() WHERE "productId"=${l.productId} AND "onHand"-"reserved">=${l.quantity}`;
        if(updated!==1)conflict('OUT_OF_STOCK');
      }
      const contactSnapshot={...data.contact,...(profile?.customerType==='CORPORATE'?{organization:profile.organizationName,taxId:profile.taxId,legalAddress:profile.legalAddress}:{})};
      const order=await tx.order.create({data:{orderNumber,customerId:userId,customerType:profile?.customerType||'PERSONAL',contactSnapshot,deliveryAddress:data.address,deliveryDate:new Date(data.deliveryDate+'T00:00:00Z'),paymentMethod:data.paymentMethod,subtotalMinor,deliveryMinor,totalMinor,idempotencyKey,requestHash,isDemo,lines:{create:lines},payments:{create:{method:data.paymentMethod,amountMinor:totalMinor}}},include});
      return summary(order);
    });
  }
  async list(userId:string){
    const [total,orders]=await this.db().$transaction([this.db().order.count({where:{customerId:userId}}),this.db().order.findMany({where:{customerId:userId},orderBy:[{createdAt:'desc'},{id:'desc'}],take:50,include})],{isolationLevel:'RepeatableRead'});
    return {total,orders:orders.map(summary)};
  }
  async cancel(userId:string,id:string){
    return this.transaction(async tx=>{
      const order=await tx.order.findFirst({where:{id,customerId:userId},include});
      if(!order)throw new NotFoundException({code:'ORDER_NOT_FOUND'});
      if(order.status==='CANCELLED')return summary(order);
      if(order.status!=='PENDING'||order.source!=='STOREFRONT'||!order.requestHash||order.payments.some(p=>p.status!=='PENDING'))conflict('ORDER_NOT_CANCELLABLE');
      const updated=await tx.order.updateMany({where:{id,status:'PENDING'},data:{status:'CANCELLED'}});
      if(updated.count!==1)conflict('ORDER_NOT_CANCELLABLE');
      await stockContext(tx,'ORDER_CANCELLED',order.orderNumber);
      for(const l of [...order.lines].sort((a,b)=>(a.productId||'').localeCompare(b.productId||''))){
        if(!l.productId)conflict('ORDER_NOT_CANCELLABLE');
        const n=await tx.$executeRaw`UPDATE "inventory" SET "reserved"="reserved"-${l.quantity},"updatedAt"=now() WHERE "productId"=${l.productId} AND "reserved">=${l.quantity}`;
        if(n!==1)conflict('ORDER_NOT_CANCELLABLE');
      }
      await tx.payment.updateMany({where:{orderId:id,status:'PENDING'},data:{status:'CANCELLED'}});
      return summary(await tx.order.findUniqueOrThrow({where:{id},include}));
    });
  }
}
@Controller('orders')
export class OrdersController{
  constructor(private readonly orders:OrderService,private readonly auth:CustomerAuth){}
  @Post() @HttpCode(200) @Header('Cache-Control','no-store')
  async create(@Req() req:Request,@Body() body:unknown){this.auth.protect(req);this.auth.limitOrders(req);return this.orders.create(body,await this.auth.optionalUserId(req));}
  @Get() @Header('Cache-Control','no-store')
  async list(@Req() req:Request){return this.orders.list(await this.auth.userId(req));}
  @Post(':id/cancel') @HttpCode(200) @Header('Cache-Control','no-store')
  async cancel(@Req() req:Request,@Param('id') id:string){this.auth.protect(req);return this.orders.cancel(await this.auth.userId(req),id);}
}
