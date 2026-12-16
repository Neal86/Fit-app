import {test,before,after} from 'node:test';import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';import{mkdtempSync,rmSync}from'node:fs';import{tmpdir}from'node:os';import{join}from'node:path';import{once}from'node:events';
import{collect,normalizeMetrics,readJsonBounded,parseConnectors,readReelGuardConversion}from'./metrics.mjs';
const port=35100+Math.floor(Math.random()*500),origin=`http://127.0.0.1:${port}`,dir=mkdtempSync(join(tmpdir(),'studio-test-')),token='t'.repeat(40);let server,cookie,logs='';
before(async()=>{server=spawn(process.execPath,['server.mjs'],{cwd:new URL('.',import.meta.url),env:{...process.env,PORT:String(port),APP_ORIGIN:origin,DATA_DIR:dir,BOOTSTRAP_TOKEN:token,ADMIN_EMAIL:'admin@example.com'},stdio:['ignore','pipe','pipe']});server.stdout.on('data',x=>logs+=x);server.stderr.on('data',x=>logs+=x);for(let i=0;i<100;i++){try{if((await fetch(origin+'/healthz')).ok)return}catch{}await new Promise(r=>setTimeout(r,30))}throw Error('Server failed to start')});
after(async()=>{const exited=once(server,'exit');server.kill();await exited;rmSync(dir,{recursive:true,force:true})});
async function call(path,body,headers={}){return fetch(origin+'/api/'+path,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json',Origin:origin,'X-Studio-Request':'1'}:{}),...(cookie?{Cookie:cookie}:{}),...headers},body:body?JSON.stringify(body):undefined})}
test('setup requires secret and same origin, only runs once; session remains HttpOnly',async()=>{
 assert.equal((await call('apps/reelguard/conversion')).status,401);assert.equal((await call('audit')).status,401);assert.equal((await call('setup',{token,password:'Password test 123'},{Origin:'https://evil.invalid'})).status,403);
 assert.equal((await call('setup',{token:'bad',password:'Password test 123'})).status,403);
 const r=await call('setup',{token,password:'Password test 123'});assert.equal(r.status,201);const raw=r.headers.get('set-cookie');assert.match(raw,/HttpOnly/);assert.match(raw,/SameSite=Strict/);cookie=raw.split(';')[0];
 assert.equal((await call('setup',{token,password:'another password'})).status,409);assert.equal((await call('audit')).status,200);assert.equal((await call('apps/reelguard/conversion')).status,503);
 assert.equal((await fetch(origin+'/server.mjs')).status,404);assert.ok(!logs.includes(token));
});
test('password rotation invalidates old sessions and logout revokes current one',async()=>{
 const old=cookie;const r=await call('password',{old:'Password test 123',password:'Replacement 456 pass'});assert.equal(r.status,200);cookie=r.headers.get('set-cookie').split(';')[0];assert.equal((await call('audit',null,{Cookie:old})).status,401);
 assert.equal((await call('logout',{})).status,200);assert.equal((await call('audit')).status,401);
 assert.equal((await call('login',{email:'admin@example.com',password:'Password test 123'})).status,401);assert.equal((await call('login',{email:'admin@example.com',password:'Replacement 456 pass'})).status,200);
});
test('collector hides credentials, separates missing data from zero and refuses redirects',async()=>{
 const app={id:'x',name:'X',url:'https://app.example',path:'/api/studio/metrics'};let options;
 const row=await collect(app,'a'.repeat(40),async(url,o)=>{options=o;return o.method==='HEAD'?new Response('',{status:200}):Response.json({users:0,active30d:null,pro:2,secret:'hidden',money:{currencies:[{currency:'usd',gross:100}]}})});
 assert.equal(row.metrics.users,0);assert.equal(row.metrics.active30d,null);assert.equal(options.redirect,'error');assert.ok(!JSON.stringify(row).includes('hidden'));assert.ok(!JSON.stringify(row).includes('a'.repeat(40)));
 const unavailable=await collect(app,'a'.repeat(40),async()=>new Response('',{status:503}));assert.equal(unavailable.metrics,null);assert.equal(unavailable.connection,'error');
 const unconfigured=await collect(app,undefined,async()=>new Response('',{status:200}));assert.equal(unconfigured.metrics,null);assert.equal(unconfigured.connection,'not_configured');
});
test('invalid or oversized metrics fail closed',async()=>{assert.throws(()=>normalizeMetrics({users:-1}));assert.throws(()=>normalizeMetrics({users:'12'}));await assert.rejects(readJsonBounded(new Response('x'.repeat(100)),10),/too large/)});

test('extra connectors preserve existing integrations and accept only tokens',()=>{
 const a='a'.repeat(40),b='b'.repeat(40);const result=parseConnectors(JSON.stringify({okifit:{token:a}}),JSON.stringify({giftelvo:{token:b,url:'https://evil.invalid'}}));
 assert.equal(result.okifit.token,a);assert.deepEqual(result.giftelvo,{token:b});assert.throws(()=>parseConnectors('{}','[]'));
});
test('trusted alternate origin stays private and local-only apps never receive tokens',async()=>{
 const seen=[];const fake=async(url,o)=>{seen.push([url,o]);return o.method==='HEAD'?new Response('',{status:200}):Response.json({users:2})};
 const row=await collect({id:'shop',url:'https://shop.example',path:'/studio/metrics',metricsUrl:'https://admin.shop.example/studio/metrics'},'a'.repeat(40),fake);
 assert.equal(seen[1][0],'https://admin.shop.example/studio/metrics');assert.equal(row.connection,'connected');assert.equal(row.metricsUrl,undefined);
 seen.length=0;const local=await collect({id:'local',url:'https://local.example',note:'设备本地数据'},'a'.repeat(40),fake);assert.equal(seen.length,1);assert.equal(seen[0][1].headers,undefined);assert.equal(local.metrics,null);assert.equal(local.connection,'not_applicable');
});

test('availability falls back to GET for apps without HEAD support',async()=>{
 const methods=[];const row=await collect({id:'local',url:'https://app.example'},undefined,async(url,o)=>{methods.push(o.method);assert.equal(o.headers,undefined);return new Response('',{status:o.method==='HEAD'?404:200})});
 assert.deepEqual(methods,['HEAD','GET']);assert.equal(row.status,'online');assert.equal(row.metrics,null);
});

test('ReelGuard conversion is scoped and exposes only validated aggregate counts',async()=>{
 const app={id:'reelguard',url:'https://reel.okimonkey.com',path:'/api/studio/metrics'};
 const bearer='r'.repeat(40);
 const source={source:'studio_reelguard',windowDays:30,arrivals:2,firstWave:1,firstPurchase:0,accountId:'private'};
 let calls=0;
 const remote=async(url,options)=>{
  calls++;
  assert.equal(url,'https://reel.okimonkey.com/api/studio/metrics');
  assert.equal(options.headers.Authorization,'Bearer '+bearer);
  assert.equal(options.redirect,'error');
  return Response.json({conversion:source});
 };
 assert.equal(await readReelGuardConversion({...app,id:'giftelvo'},bearer,remote),null);
 assert.equal(await readReelGuardConversion(app,'short',remote),null);
 assert.equal(calls,0);
 assert.deepEqual(await readReelGuardConversion(app,bearer,remote),{windowDays:30,arrivals:2,firstWave:1,firstPurchase:0});
 source.firstWave=3;
 assert.equal(await readReelGuardConversion(app,bearer,remote),null);
});
