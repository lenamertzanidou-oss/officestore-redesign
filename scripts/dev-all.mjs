import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { spawn, execFile } from 'node:child_process';
import { constants } from 'node:fs';
import { access, copyFile, readFile, unlink, writeFile } from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEnv, promisify } from 'node:util';

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BACKEND=join(ROOT,'backend');
const HOST='127.0.0.1';
const CONTROL_PORT=3011;
const SERVICE='officestore-dev-all';
const projectId=createHash('sha256').update(process.platform==='win32'?ROOT.toLowerCase():ROOT).digest('hex');
const sessionFile=join(BACKEND,'.dev-all-session.json');
const exec=promisify(execFile);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const endpoint=path=>`http://${HOST}:${CONTROL_PORT}${path}`;

export function assertLocalConfig(env){
  if(env.NODE_ENV==='production')throw new Error('dev:all is for local development only.');
  let url;
  try{url=new URL(env.DATABASE_URL);}catch{throw new Error('Set DATABASE_URL in backend/.env to the local officestore_dev database.');}
  if(!['postgresql:','postgres:'].includes(url.protocol)||!['127.0.0.1','localhost','[::1]'].includes(url.hostname)||url.port!=='5433'||url.pathname!=='/officestore_dev')
    throw new Error('dev:all requires local PostgreSQL officestore_dev on port 5433. It will not migrate another database.');
  if(env.API_HOST&&env.API_HOST!==HOST||env.API_PORT&&env.API_PORT!=='3001')
    throw new Error('dev:all requires API_HOST=127.0.0.1 and API_PORT=3001.');
  if(!env.POSTGRES_PASSWORD)throw new Error('POSTGRES_PASSWORD is missing in backend/.env.');
}

export const isLocalDockerHost=host=>typeof host==='string'&&(/^unix:\/\/\//.test(host)||/^npipe:\/\/\/\/\.\/pipe\//i.test(host)||/^tcp:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host));
export function portFree(port,host=HOST){
  return new Promise(resolve=>{
    const server=net.createServer();
    server.once('error',()=>resolve(false));
    server.listen({host,port,exclusive:true},()=>server.close(()=>resolve(true)));
  });
}
async function json(url,options={}){
  try{
    const response=await fetch(url,{...options,signal:AbortSignal.timeout(1500),redirect:'error'});
    if(!response.ok)return null;
    return await response.json();
  }catch{return null;}
}
function sameProject(status){return status?.service===SERVICE&&status.projectId===projectId;}
const status=()=>json(endpoint('/status'));
function explainPort(port){
  return new Error(`Port ${port} is occupied by a separate process. Stop the old ${port===3001?'Backend':'Frontend'} terminal with Ctrl+C, then run npm.cmd run dev:all again. No other process was stopped.`);
}
async function checkAppPorts(){
  for(const port of [3001,5173])if(!await portFree(port))throw explainPort(port);
}
async function waitFor(check,timeout=30000){
  const until=Date.now()+timeout;
  do{if(await check())return true;await sleep(300);}while(Date.now()<until);
  return false;
}
async function stopExisting(){
  const current=await status();
  if(!sameProject(current)){
    if(await portFree(CONTROL_PORT)){console.log('[OfficeStore] No managed dev session is running.');return;}
    throw new Error('Control port 3011 is occupied by an unknown process. Nothing was stopped.');
  }
  if(current.state!=='stopping'){
    let session;
    try{session=JSON.parse(await readFile(sessionFile,'utf8'));}catch{throw new Error('Cannot verify the managed session. Press Ctrl+C in its original terminal.');}
    if(session.projectId!==projectId||typeof session.token!=='string')throw new Error('Cannot verify the managed session. Nothing was stopped.');
    const stopped=await json(endpoint('/stop'),{method:'POST',headers:{'X-OfficeStore-Dev-Token':session.token}});
    if(!stopped?.accepted)throw new Error('The managed session did not accept shutdown. Use Ctrl+C in its terminal.');
  }
  if(!await waitFor(()=>portFree(CONTROL_PORT),180000))throw new Error('Shutdown is still in progress. Wait for it to finish before starting again.');
  console.log('[OfficeStore] Managed Frontend and Backend stopped. PostgreSQL data was preserved.');
}
async function prepareConfig(){
  try{await copyFile(join(BACKEND,'.env.example'),join(BACKEND,'.env'),constants.COPYFILE_EXCL);console.log('[OfficeStore] Created backend/.env from the local example.');}catch(e){if(e.code!=='EEXIST')throw e;}
  const fileEnv=parseEnv(await readFile(join(BACKEND,'.env'),'utf8'));
  const env={...fileEnv,...process.env};
  assertLocalConfig(env);
  return env;
}
function run(command,args,{cwd=ROOT,env=process.env,timeout=180000}={}){
  return new Promise((resolve,reject)=>{
    const child=spawn(command,args,{cwd,env,stdio:'inherit',windowsHide:true});
    let timedOut=false;
    const timer=setTimeout(()=>{timedOut=true;child.kill();},timeout);
    child.once('error',error=>{clearTimeout(timer);reject(error);});
    child.once('exit',(code,signal)=>{clearTimeout(timer);if(code===0&&!timedOut)resolve();else reject(new Error(`${command} ${args.slice(0,2).join(' ')} ${timedOut?'timed out':`failed (${code??signal})`}`));});
  });
}
async function dockerReady(env){
  // Guard against accidentally deploying to a remote Docker context.
  if(env.DOCKER_HOST&&!isLocalDockerHost(env.DOCKER_HOST))throw new Error('Remote DOCKER_HOST is not allowed for dev:all.');
  let host;
  try{host=(await exec('docker',['context','inspect','--format','{{.Endpoints.docker.Host}}'],{cwd:BACKEND,env,timeout:10000,windowsHide:true})).stdout.trim();}
  catch{throw new Error('Docker is unavailable. Install/open Docker Desktop and try again.');}
  if(!isLocalDockerHost(host))throw new Error('Select a local Docker Desktop context before starting dev:all.');
  const engine=async()=>{try{await exec('docker',['info','--format','{{.ServerVersion}}'],{cwd:BACKEND,env,timeout:5000,windowsHide:true});return true;}catch{return false;}};
  if(await engine())return;
  if(process.platform==='win32'||process.platform==='darwin'){
    console.log('[OfficeStore] Starting Docker Desktop...');
    try{await run('docker',['desktop','start'],{cwd:BACKEND,env,timeout:120000});}catch{console.log('[OfficeStore] Docker Desktop did not start automatically; open it if needed.');}
    if(await waitFor(engine,90000))return;
  }
  throw new Error('Docker engine is not running. Open Docker Desktop, wait for Engine running, then retry.');
}
async function ensureDeps(dir,entries){
  const modules=join(dir,'node_modules');
  const lock=await readFile(join(dir,'package-lock.json'),'utf8');
  const fingerprint=createHash('sha256').update(lock).digest('hex');
  const stamp=join(modules,'.officestore-dev-lock');
  let installed=false,previous;
  try{
    await Promise.all(entries.map(entry=>access(join(modules,entry))));
    const manifest=JSON.parse(await readFile(join(dir,'package.json'),'utf8'));
    const expected=JSON.parse(lock).packages;
    const direct=Object.keys({...manifest.dependencies,...manifest.devDependencies});
    installed=(await Promise.all(direct.map(async name=>{
      const actual=JSON.parse(await readFile(join(modules,name,'package.json'),'utf8'));
      return actual.version===expected['node_modules/'+name]?.version;
    }))).every(Boolean);
  }catch{}
  try{previous=(await readFile(stamp,'utf8')).trim();}catch{}
  if(!installed||(previous&&previous!==fingerprint)){
    const npm=process.env.npm_execpath;
    if(!npm)throw new Error('Missing or outdated dependencies; run through npm.cmd run dev:all.');
    console.log(`[OfficeStore] Installing dependencies in ${dir===ROOT?'Frontend':'Backend'}...`);
    await run(process.execPath,[npm,'ci'],{cwd:dir,timeout:300000});
    await Promise.all(entries.map(entry=>access(join(modules,entry))));
  }
  await writeFile(stamp,fingerprint+'\n');
}
function safeToken(a,b){
  if(typeof a!=='string'||typeof b!=='string')return false;
  const left=Buffer.from(a),right=Buffer.from(b);
  return left.length===right.length&&timingSafeEqual(left,right);
}

async function start({seed=false}={}){
  const existing=await status();
  if(sameProject(existing)){
    console.log(`[OfficeStore] Already ${existing.state}. No second process started.\nhttp://127.0.0.1:5173/\nUse npm.cmd run dev:restart after updating Backend code.`);
    return;
  }
  const token=randomBytes(32).toString('hex');
  let state='starting',stopping=false,failed=false,vite,api,apiExited=true,registered=false;
  let beginStopping;
  const stopRequested=new Promise(resolve=>{beginStopping=resolve;});
  function requestStop(){if(!stopping){stopping=true;state='stopping';beginStopping();}}
  const control=http.createServer((req,res)=>{
    res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');
    if(req.method==='GET'&&req.url==='/status')return res.end(JSON.stringify({service:SERVICE,projectId,state}));
    if(req.method==='POST'&&req.url==='/stop'&&!req.headers.origin&&safeToken(req.headers['x-officestore-dev-token'],token)){
      res.writeHead(202);res.end(JSON.stringify({accepted:true}));requestStop();return;
    }
    res.writeHead(404);res.end('{}');
  });
  // This control listener is our singleton lock. The OS releases it on exit.
  try{await new Promise((resolve,reject)=>{control.once('error',reject);control.listen({host:HOST,port:CONTROL_PORT,exclusive:true},resolve);});}
  catch{const current=await status();if(sameProject(current)){console.log(`[OfficeStore] Already ${current.state}. No second process started.`);return;}throw new Error('Control port 3011 is occupied by another process. Nothing was stopped.');}
  const onSignal=()=>requestStop();
  process.on('SIGINT',onSignal);process.on('SIGTERM',onSignal);
  const checkStop=()=>{if(stopping)throw new Error('Startup cancelled.');};
  const step=async(fn)=>{checkStop();await fn();checkStop();};
  try{
    await writeFile(sessionFile,JSON.stringify({projectId,token}),{mode:0o600});registered=true;
    await checkAppPorts();
    const env=await prepareConfig();checkStop();
    await step(()=>ensureDeps(ROOT,['vite/package.json']));
    await step(()=>ensureDeps(BACKEND,['prisma/package.json','typescript/package.json']));
    await step(()=>dockerReady(env));
    console.log('[OfficeStore] Starting PostgreSQL (existing volume preserved)...');
    await step(()=>run('docker',['compose','up','-d','--wait','--wait-timeout','120'],{cwd:BACKEND,env,timeout:150000}));
    const prisma=join(BACKEND,'node_modules','prisma','build','index.js');
    const tsc=join(BACKEND,'node_modules','typescript','bin','tsc');
    const node=(args)=>run(process.execPath,args,{cwd:BACKEND,env});
    console.log('[OfficeStore] Applying pending database migrations...');
    await step(()=>node([prisma,'migrate','deploy']));
    await step(()=>node([prisma,'generate']));
    await step(()=>node([tsc,'-p','tsconfig.json']));
    if(seed)await step(()=>node([join(BACKEND,'dist','seed-catalog.js')]));
    await checkAppPorts();checkStop();
    console.log('[OfficeStore] Starting Backend...');
    api=spawn(process.execPath,[join(BACKEND,'dist','main.js')],{cwd:BACKEND,env,stdio:'inherit',windowsHide:true});
    apiExited=false;
    api.once('error',error=>{apiExited=true;failed=true;console.error('[OfficeStore] Backend failed:',error.message);requestStop();});
    api.once('exit',(code)=>{apiExited=true;if(!stopping){failed=true;console.error('[OfficeStore] Backend exited:',code);requestStop();}});
    if(!await waitFor(async()=>stopping||((await json('http://127.0.0.1:3001/api/v1/ready'))?.database==='ok'),30000))throw new Error('Backend database readiness check failed.');
    checkStop();
    console.log('[OfficeStore] Starting Frontend...');
    const {createServer}=await import('vite');
    vite=await createServer({root:ROOT,server:{host:HOST,port:5173,strictPort:true}});
    await vite.listen();checkStop();
    if((await json('http://127.0.0.1:5173/api/v1/ready'))?.database!=='ok')throw new Error('Frontend proxy could not reach the Backend.');
    state='ready';
    console.log('\n[OfficeStore] READY — http://127.0.0.1:5173/\nFrontend + Backend + PostgreSQL connected.\nCtrl+C stops both web servers; database data is preserved.\n');
    await stopRequested;
  }catch(error){if(!stopping){failed=true;console.error('[OfficeStore]',error.message);}}
  finally{
    requestStop();
    if(vite)await vite.close().catch(()=>{});
    if(api&&!apiExited){
      api.kill('SIGTERM');
      if(!await waitFor(()=>apiExited,5000)){api.kill('SIGKILL');await waitFor(()=>apiExited,3000);}
    }
    if(registered)await unlink(sessionFile).catch(()=>{});
    await new Promise(resolve=>{control.close(resolve);control.closeAllConnections?.();});
    process.removeListener('SIGINT',onSignal);process.removeListener('SIGTERM',onSignal);
    console.log('[OfficeStore] Web servers stopped. Docker database/volume left intact.');
  }
  if(failed)process.exitCode=1;
}

async function main(args){
  const [major,minor]=process.versions.node.split('.').map(Number);
  if(!(major===22&&minor>=12||major>=24))throw new Error('Node.js 22.12+ (22.x) or 24+ is required.');
  const allowed=['--stop','--restart','--seed'];
  if(args.some(arg=>!allowed.includes(arg))||args.includes('--stop')&&(args.includes('--restart')||args.includes('--seed')))throw new Error('Use dev:all, dev:stop, dev:restart, or dev:all -- --seed.');
  if(args.includes('--stop')||args.includes('--restart'))await stopExisting();
  if(!args.includes('--stop'))await start({seed:args.includes('--seed')});
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)main(process.argv.slice(2)).catch(error=>{console.error('[OfficeStore]',error.message);process.exitCode=1;});
