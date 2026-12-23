import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import {assertLocalConfig,isLocalDockerHost,portFree} from '../scripts/dev-all.mjs';

const env={DATABASE_URL:'postgresql://officestore:test@127.0.0.1:5433/officestore_dev',POSTGRES_PASSWORD:'test'};
test('unified launcher only uses local development database and fixed loopback API',()=>{
  assert.doesNotThrow(()=>assertLocalConfig(env));
  for(const overrides of [
    {DATABASE_URL:'postgresql://officestore:test@database.example.com:5433/officestore_dev'},
    {DATABASE_URL:'postgresql://officestore:test@127.0.0.1:5433/production'},
    {DATABASE_URL:'postgresql://officestore:test@127.0.0.1:5432/officestore_dev'},
    {API_PORT:'3005'}, {API_HOST:'0.0.0.0'}, {NODE_ENV:'production'}, {POSTGRES_PASSWORD:''},
  ])assert.throws(()=>assertLocalConfig({...env,...overrides}));
});
test('remote Docker contexts are not accepted',()=>{
  for(const host of ['unix:///var/run/docker.sock','npipe:////./pipe/dockerDesktopLinuxEngine','tcp://127.0.0.1:2375'])assert.equal(isLocalDockerHost(host),true);
  for(const host of ['ssh://host','tcp://remote.example.com:2375','npipe:////server/pipe/docker',''])assert.equal(isLocalDockerHost(host),false);
});
test('port probe detects occupancy and releases its own listener',async()=>{
  const server=net.createServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const port=server.address().port;
  try{assert.equal(await portFree(port),false);}finally{await new Promise(resolve=>server.close(resolve));}
  assert.equal(await portFree(port),true);
  assert.equal(await portFree(port),true);
});
