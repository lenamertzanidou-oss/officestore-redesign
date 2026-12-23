import { createHash, randomBytes } from 'node:crypto';
import { HttpException, UnauthorizedException, ServiceUnavailableException } from '@nestjs/common';
import { Request, CustomerAuth } from './auth';
import { loginInput } from './auth-validation';
import { DatabaseService } from './database';
import { ApiConfig } from './config';
import { verifyPassword } from './password';

const COOKIE='os_admin_session';
const MAX_AGE=8*60*60;
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
type Response={setHeader(name:string,value:string):void};
function token(req:Request){
  const raw=req.headers.cookie;
  if(typeof raw!=='string')return;
  const parts=raw.split(';').map(s=>s.trim()).filter(s=>s.startsWith(COOKIE+'='));
  const value=parts.length===1?parts[0].slice(COOKIE.length+1):'';
  return /^[A-Za-z0-9_-]{43}$/.test(value)?value:undefined;
}
export class AdminAuth {
  private buckets=new Map<string,{count:number;until:number}>();
  constructor(private readonly database:DatabaseService,private readonly config:ApiConfig,private readonly customerAuth:CustomerAuth){}
  private db(){if(!this.database.client)throw new ServiceUnavailableException({code:'DATABASE_UNAVAILABLE'});return this.database.client;}
  protect(req:Request){this.customerAuth.protect(req);}
  private limit(key:string,max:number){
    const now=Date.now();for(const [k,b] of this.buckets)if(b.until<=now)this.buckets.delete(k);
    let b=this.buckets.get(key);if(!b){if(this.buckets.size>=5000)throw new HttpException({code:'TRY_LATER'},429);b={count:0,until:now+15*60*1000};this.buckets.set(key,b);}
    if(b.count>=max)throw new HttpException({code:'TRY_LATER'},429);b.count++;
  }
  private cookie(res:Response,value:string,clear=false){
    res.setHeader('Set-Cookie',`${COOKIE}=${value}; Max-Age=${clear?0:MAX_AGE}; Path=/api/v1/admin; HttpOnly; SameSite=Strict${this.config.secureCookies?'; Secure':''}`);
  }
  async login(req:Request,res:Response,body:unknown){
    this.protect(req);const input=loginInput(body);
    this.limit('ip:'+(req.socket.remoteAddress||'unknown'),30);this.limit('email:'+input.email,5);
    const user=await this.db().user.findUnique({where:{email:input.email},select:{id:true,email:true,role:true,isActive:true,passwordHash:true}});
    const eligible=user?.role==='ADMIN'&&user.isActive;
    let valid=false;try{valid=await verifyPassword(input.password,eligible?user.passwordHash:null);}catch(e){if(e instanceof Error&&e.message==='PASSWORD_WORK_BUSY')throw new HttpException({code:'TRY_LATER'},429);throw e;}
    if(!eligible||!valid||!user)throw new UnauthorizedException({code:'INVALID_CREDENTIALS'});
    const value=randomBytes(32).toString('base64url'),previous=token(req);
    await this.db().$transaction(async tx=>{
      // Prevent a login with the old password from creating a new session
      // concurrently with a local administrator password reset.
      const current=await tx.$queryRaw<Array<{id:string}>>`SELECT id FROM "users" WHERE id=${user.id} AND role='ADMIN' AND "isActive"=true AND "passwordHash"=${user.passwordHash} FOR UPDATE`;
      if(current.length!==1)throw new UnauthorizedException({code:'INVALID_CREDENTIALS'});
      if(previous)await tx.adminSession.deleteMany({where:{tokenHash:hash(previous)}});
      await tx.adminSession.deleteMany({where:{userId:user.id,expiresAt:{lte:new Date()}}});
      await tx.adminSession.create({data:{tokenHash:hash(value),userId:user.id,expiresAt:new Date(Date.now()+MAX_AGE*1000)}});
    });
    this.cookie(res,value);return {id:user.id,email:user.email,role:'ADMIN'};
  }
  async me(req:Request){
    const value=token(req);
    if(!value)throw new UnauthorizedException({code:'INVALID_SESSION'});
    const s=await this.db().adminSession.findUnique({where:{tokenHash:hash(value)},select:{expiresAt:true,user:{select:{id:true,email:true,role:true,isActive:true}}}});
    if(!s||s.expiresAt<=new Date()||!s.user.isActive||s.user.role!=='ADMIN')throw new UnauthorizedException({code:'INVALID_SESSION'});
    return {id:s.user.id,email:s.user.email,role:'ADMIN'};
  }
  async logout(req:Request,res:Response){
    this.protect(req);const value=token(req);if(value)await this.db().adminSession.deleteMany({where:{tokenHash:hash(value)}});this.cookie(res,'',true);return {status:'ok'};
  }
}
