import {BadRequestException,CanActivate,Controller,ExecutionContext,Get,Header,Injectable,NotFoundException,Param,Post,Req,Res,ServiceUnavailableException,StreamableFile,UploadedFile,UseGuards,UseInterceptors} from '@nestjs/common';
import {FileInterceptor} from '@nestjs/platform-express';
import {createHash} from 'node:crypto';
import {AdminAuth} from './admin-auth';
import {Request} from './auth';
import {DatabaseService} from './database';
const max=5*1024*1024;
export const mediaPath=/^\/api\/v1\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function invalid():never{throw new BadRequestException({code:'INVALID_IMAGE'});}
export function detectImage(bytes:Buffer):string{
  if(!Buffer.isBuffer(bytes)||bytes.length>max||bytes.length<16)invalid();
  // Recognize only raster formats; SVG, HTML, executables and data URLs are rejected.
  if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.subarray(12,16).toString()==='IHDR'&&bytes.length>=33&&bytes.subarray(bytes.length-8,bytes.length-4).toString()==='IEND')return 'image/png';
  if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217)return 'image/jpeg';
  if(bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP'&&bytes.readUInt32LE(4)+8===bytes.length&&['VP8 ','VP8L','VP8X'].includes(bytes.subarray(12,16).toString()))return 'image/webp';
  return invalid();
}
@Injectable()
export class MediaService{
  constructor(private readonly database:DatabaseService){}
  private db(){if(!this.database.client)throw new ServiceUnavailableException({code:'DATABASE_UNAVAILABLE'});return this.database.client;}
  async save(file:{buffer:Buffer}|undefined){
    if(!file)invalid();
    const mime=detectImage(file.buffer),digest=createHash('sha256').update(file.buffer).digest('hex');
    const row=await this.db().catalogMedia.upsert({where:{digest},create:{digest,mime,bytes:new Uint8Array(file.buffer)},update:{},select:{id:true,mime:true}});
    return {url:'/api/v1/media/'+row.id,mime:row.mime};
  }
  async read(id:string){
    if(!mediaPath.test('/api/v1/media/'+id))throw new NotFoundException();
    const row=await this.db().catalogMedia.findUnique({where:{id}});
    if(!row)throw new NotFoundException();return row;
  }
}
@Injectable()
export class MediaAdminGuard implements CanActivate{
  constructor(private readonly auth:AdminAuth){}
  async canActivate(ctx:ExecutionContext){const req=ctx.switchToHttp().getRequest<Request>();this.auth.protect(req);await this.auth.me(req);return true;}
}
@Controller()
export class MediaController{
  constructor(private readonly media:MediaService){}
  @Post('admin/media') @UseGuards(MediaAdminGuard) @UseInterceptors(FileInterceptor('image',{limits:{fileSize:max,files:1,fields:0,parts:2}})) @Header('Cache-Control','no-store')
  upload(@UploadedFile() file:{buffer:Buffer}|undefined){return this.media.save(file);}
  @Get('media/:id') @Header('X-Content-Type-Options','nosniff') @Header('Cache-Control','public, max-age=31536000, immutable')
  async read(@Param('id') id:string){const row=await this.media.read(id);return new StreamableFile(Buffer.from(row.bytes),{type:row.mime,length:row.bytes.byteLength});}
}
