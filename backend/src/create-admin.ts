import 'dotenv/config';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { email, password } from './auth-validation';
import { hashPassword } from './password';
import { readConfig } from './config';
import { DatabaseService } from './database';
import { resetAdminPassword } from './admin-credentials';

async function ask(prompt:string,secret=false){
  process.stdout.write(prompt);
  const output=new Writable({write(chunk,_encoding,done){if(!secret)process.stdout.write(chunk);done();}});
  const rl=createInterface({input:process.stdin,output,terminal:true});
  const answer=await new Promise<string>((resolve,reject)=>{
    rl.once('SIGINT',()=>{rl.close();reject(new Error('Cancelled'));});
    rl.once('close',()=>reject(new Error('Input closed')));
    rl.question('',value=>{resolve(value);rl.close();});
  });
  if(secret)process.stdout.write('\n');
  return answer;
}
async function run(){
  if(!process.stdin.isTTY||!process.stdout.isTTY)throw new Error('Run this command interactively in a terminal.');
  const url=readConfig().databaseUrl;
  if(!url||process.env.NODE_ENV==='production')throw new Error('Local development database required.');
  const parsed=new URL(url);
  if(!['localhost','127.0.0.1','[::1]'].includes(parsed.hostname)||parsed.pathname!=='/officestore_dev')throw new Error('Only local officestore_dev is allowed.');
  const db=new DatabaseService(url);
  try{
    if(await db.readiness()!=='ok')throw new Error('Start the updated app first (npm run dev:all) to apply migrations.');
    const reset=process.argv.includes('--reset');
    const address=email(await ask(reset?'Existing administrator email: ':'New administrator email: '));
    const existing=await db.client!.user.findUnique({where:{email:address},select:{id:true,role:true,isActive:true}});
    if(reset&&(!existing||existing.role!=='ADMIN'||!existing.isActive))throw new Error('No active administrator with that email. Create a separate admin account instead.');
    if(!reset&&existing)throw new Error(existing.role==='ADMIN'?'This administrator already exists. To change its password, run npm run admin:reset.':'This email belongs to a different account. Choose a separate administrator email.');
    const pass=password(await ask('New administrator password (at least 15 characters, hidden): ',true),true);
    if(pass!==await ask('Repeat password (hidden): ',true))throw new Error('Passwords do not match.');
    if(reset){
      await resetAdminPassword(db.client!,address,pass);
      console.log('Administrator password reset. Previous admin sessions have been signed out.');
    }else{
      await db.client!.user.create({data:{email:address,passwordHash:await hashPassword(pass),role:'ADMIN',isActive:true}});
      console.log('Administrator created.');
    }
    console.log('Open http://127.0.0.1:5173/admin');
  }finally{await db.onModuleDestroy();}
}
run().catch(e=>{console.error(e instanceof Error&&!(e as any).code?e.message:'Administrator creation failed. Check the inputs and local database.');process.exitCode=1;});
