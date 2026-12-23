import 'dotenv/config';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { email, password } from './auth-validation';
import { hashPassword } from './password';
import { readConfig } from './config';
import { DatabaseService } from './database';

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
    const address=email(await ask('New administrator email: '));
    if(await db.client!.user.findUnique({where:{email:address},select:{id:true}}))throw new Error('This email is already used. Choose a separate administrator email.');
    const pass=password(await ask('New administrator password (at least 15 characters, hidden): ',true),true);
    if(pass!==await ask('Repeat password (hidden): ',true))throw new Error('Passwords do not match.');
    await db.client!.user.create({data:{email:address,passwordHash:await hashPassword(pass),role:'ADMIN',isActive:true}});
    console.log('Administrator created. Open http://127.0.0.1:5173/admin');
  }finally{await db.onModuleDestroy();}
}
run().catch(e=>{console.error(e instanceof Error&&!(e as any).code?e.message:'Administrator creation failed. Check the inputs and local database.');process.exitCode=1;});
