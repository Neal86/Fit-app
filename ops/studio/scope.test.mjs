import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash,randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {annotate,monitored,readers} from './monitor.mjs';
import {normalizeMetrics} from './metrics.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
test('six scoped readers: six positive, thirty cross-app denials, no owner audit, no data leakage',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'scope-')),port=36100+Math.floor(Math.random()*800);
 const keys=Object.fromEntries(monitored.map(id=>[id,randomBytes(32).toString('hex')]));
 const conf=JSON.stringify(Object.fromEntries(monitored.map(id=>[id,hash(keys[id])])));
 const stub=join(dir,'fixture.mjs');
 writeFileSync(stub,"globalThis.fetch=async (url,o)=>o.method==='HEAD'?new Response(null,{status:200}):Response.json({users:3,active30d:2,pro:null,private:'private-data'})");
 const child=spawn(process.execPath,['--import',stub,'server.mjs'],{cwd:new URL('.',import.meta.url),env:{PATH:process.env.PATH,PORT:String(port),DATA_DIR:dir,STUDIO_READERS_SHA256_JSON:conf,CONNECTORS_JSON:JSON.stringify(Object.fromEntries(monitored.map(id=>[id,{token:randomBytes(32).toString('hex')}])))},stdio:'ignore'});
 t.after(async()=>{if(child.exitCode===null){const end=once(child,'exit');child.kill();await end}rmSync(dir,{recursive:true,force:true})});
 const origin='http://localhost:'+port;
 for(let i=0;i<100;i++){try{if((await fetch(origin+'/healthz')).ok)break}catch{}await new Promise(r=>setTimeout(r,25))}
 for(const id of monitored){
  const call=(path,method='GET')=>fetch(origin+'/api/'+path,{method,headers:{Authorization:'Bearer '+keys[id]}});
  for(const target of monitored){
   const r=await call('apps/'+target);
   assert.equal(r.status,target===id?200:403);
   const data=await r.json();
   if(target===id){assert.deepEqual(data.apps.map(x=>x.id),[id]);assert.equal(data.apps[0].metrics.users,3)}
   else assert.equal(data.apps,undefined);
   assert.ok(!JSON.stringify(data).includes('private-data'));
  }
  for(const path of ['apps','alerts'])assert.deepEqual((await (await call(path)).json()).apps.map(x=>x.id),[id]);
  assert.equal((await call('audit')).status,403);
  assert.equal((await call('apps?app='+monitored.find(x=>x!==id))).status,403);
 }
 assert.throws(()=>readers(JSON.stringify({okifit:hash(keys.lucas),lucas:hash(keys.lucas)}),{}));
 assert.throws(()=>readers(conf,{lucas:{token:keys.lucas}}));
});
test('all six: outage, deduplication, recovery, missing coverage, currency and ads evidence',()=>{
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE studio_alerts(id INTEGER PRIMARY KEY,app TEXT,state TEXT,ts INTEGER)');
 for(const id of monitored){
  const bad={id,status:'unreachable',connection:'error',checkedAt:1};
  assert.ok(annotate(bad,db).alerts.includes('统计采集失败'));
  assert.equal(annotate(bad,db).history.length,1);
  const row={id,status:'online',connection:'connected',checkedAt:2,metrics:normalizeMetrics({users:2,active30d:3})};
  assert.ok(annotate(row,db).alerts.includes('人数异常'));
  assert.ok(row.alerts.includes('缺广告事件'));
  row.metrics=normalizeMetrics({users:2,active30d:1,ads:{source:'AdMob',since:Date.now()-30*86400000,windowDays:30,impressions:5,clicks:1},money:{currencies:[{currency:'usd',gross:250}]}});
  annotate(row,db);assert.equal(row.history.length,3);
  assert.ok(!row.alerts.includes('统计采集失败'));assert.ok(!row.alerts.includes('缺广告事件'));
  assert.equal(row.metrics.money[0].gross,250);
  if(!['lucas','reelguard'].includes(id))assert.deepEqual(row.history[0].issues,[]);
  else assert.deepEqual(row.history[0].issues,['缺实收来源']);
  assert.equal(normalizeMetrics({users:0,ads:{...row.metrics.ads,since:Date.now()}}).ads,null);assert.equal(row.metrics.ads.impressions,5);
 }
 db.close();
});
