// Isolated real OS processes, shared SQLite file, synthetic loopback provider.
import { fork } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
if(process.argv[2]==='worker'){
 const {openDatabase}=await import('../server/db.mjs')
 const {createCheckout,handleEvent,cancelSubscription}=await import('../server/billing.mjs')
 const db=openDatabase(process.argv[3])
 process.on('message',async ({seq,op,args})=>{
  try{
   const f={checkout:createCheckout,event:handleEvent,delete:cancelSubscription}[op]
   const value=await f(db,...args)
   process.send({seq,ok:true,value})
  }catch(e){process.send({seq,ok:false,status:e.status??500,message:e.message})}
 })
 process.send({ready:true,pid:process.pid})
}else{
 for(const k of Object.keys(process.env))if(/^(STRIPE_|CRM_|REVENUECAT_|SMTP_|MAIL_CENTER_|AI_|OPENROUTER_|PRO_EMAILS|ADMIN_EMAILS|STUDIO_|FIT_STRIPE_SANDBOX)/.test(k))delete process.env[k]
 const dir=mkdtempSync(join(tmpdir(),'fit-multi-2219-')),path=join(dir,'fixture.db')
 const {openDatabase}=await import('../server/db.mjs')
 const db=openDatabase(path)
 const user=(id)=>db.prepare('INSERT INTO users(id,email,pass_hash,salt,created_at) VALUES(?,?,?,?,?)').run(id,id+'@example.invalid','fixture','fixture',Date.now())
 user('checkout');user('webhook');user('delete');user('other')
 db.prepare("UPDATE users SET stripe_customer_id='cus_webhook',sub_id='sub_webhook',sub_status='active' WHERE id='webhook'").run()
 const sec=Math.floor(Date.now()/1000)
 db.prepare('INSERT INTO stripe_subscription_events VALUES(?,?,?,?,?)').run('evt_initial','webhook','sub_webhook',sec,0)
 const sub=status=>({id:'sub_webhook',customer:'cus_webhook',status,current_period_end:sec+3600,metadata:{user_id:'webhook'},items:{data:[{price:{id:'price_month',recurring:{interval:'month'}}}]}})
 let providerStatus='active',blockPost=true,blockGet=true,posts=0,reads=0,checkoutCalls=[],postRelease,getRelease
 let seenPost,seenGet
 let firstPost=new Promise(r=>seenPost=r);const firstGet=new Promise(r=>seenGet=r)
 const sessions=new Map()
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://127.0.0.1')
   if(req.method==='POST'&&url.pathname==='/v1/checkout/sessions'){
    let raw='';for await(const x of req)raw+=x
    const values=new URLSearchParams(raw),key=req.headers['idempotency-key'];posts++;checkoutCalls.push({key,trial:values.get('subscription_data[trial_period_days]')})
    if(!sessions.has(key))sessions.set(key,{id:'cs_'+key,status:'open',url:'https://checkout.example.invalid/'+key})
    const value=sessions.get(key)
    if(blockPost){blockPost=false;seenPost();await new Promise(r=>postRelease=r)}
    return res.end(JSON.stringify(value))
   }
   if(req.method==='GET'&&url.pathname==='/v1/subscriptions/sub_webhook'){
    reads++;const snap=sub(providerStatus)
    if(blockGet){blockGet=false;seenGet();await new Promise(r=>getRelease=r)}
    return res.end(JSON.stringify(snap))
   }
   const found=[...sessions.values()].find(x=>url.pathname==='/v1/checkout/sessions/'+x.id||url.pathname==='/v1/checkout/sessions/'+x.id+'/expire')
   if(found){if(req.method==='POST')found.status='expired';return res.end(JSON.stringify(found))}
   res.statusCode=404;res.end('{}')
  }catch(e){res.statusCode=500;res.end(JSON.stringify({error:{message:e.message}}))}
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const env={...process.env,STRIPE_API_BASE:'http://127.0.0.1:'+server.address().port+'/v1',STRIPE_SECRET_KEY:'sk_test_fixture',STRIPE_PRICE_MONTHLY:'price_month',STRIPE_PRICE_YEARLY:'price_year',STRIPE_PRICE_FAMILY:'price_family'}
 const children=[];let seq=0
 async function child(){
  const p=fork(fileURLToPath(import.meta.url),['worker',path],{env,stdio:['ignore','inherit','inherit','ipc']});children.push(p)
  await new Promise((r,j)=>{p.once('error',j);p.once('message',m=>{assert(m.ready);console.log('WORKER',m.pid);r()})})
  return p
 }
 const call=(p,op,...args)=>new Promise((r,j)=>{const n=++seq;const on=m=>{if(m.seq===n){p.off('message',on);r(m)}};p.on('message',on);p.once('error',j);p.send({seq:n,op,args})})
 const rows=[];const check=(name,ok,detail)=>{rows.push({name,ok:!!ok,detail});console.log(name,ok?'PASS':'FAIL',JSON.stringify(detail))}
 const ev=(id,status)=>({id,type:'customer.subscription.updated',created:sec,data:{object:sub(status)}})
 try{
  const a=await child(),b=await child()
  const c1=call(a,'checkout',{id:'checkout'},'yearly','https://qa.example.invalid')
  await firstPost
  const c2=await call(b,'checkout',{id:'checkout'},'yearly','https://qa.example.invalid')
  postRelease();const c=await c1
  check('M01 concurrent same-plan checkout one provider POST',c.ok&&posts===1&&!c2.ok&&c2.status===409,{posts,status:c2.status,distinctKeys:new Set(checkoutCalls.map(x=>x.key)).size})
  const retry=await call(b,'checkout',{id:'checkout'},'yearly','https://qa.example.invalid')
  check('M02 after release same reservation returns exact URL, no extra POST',retry.ok&&retry.value===c.value&&posts===1,{posts,same:retry.value===c.value})
  const wrong=await call(b,'checkout',{id:'checkout'},'family','https://qa.example.invalid')
  check('M03 different plan rejected while attempt open',!wrong.ok&&wrong.status===409,wrong.status)
  const w1=call(a,'event',ev('evt_held','trialing'))
  await firstGet;providerStatus='unpaid'
  const w2=await call(b,'event',ev('evt_new','unpaid'))
  getRelease();await w1
  const state=()=>db.prepare("SELECT sub_status,pro_until FROM users WHERE id='webhook'").get()
  check('M04 simultaneous same-second delivery cannot ACK out-of-order stale provider snapshot',!w2.ok&&w2.status===503,{second:w2.status,after:state(),reads})
  const retried=await call(b,'event',ev('evt_new','unpaid'))
  check('M05 retry after lock release converges to canonical unpaid/no entitlement',retried.ok&&state().sub_status==='unpaid'&&state().pro_until===0,state())
  const count=db.prepare("SELECT count(*) n FROM stripe_subscription_events WHERE event_id='evt_new'").get().n
  await call(a,'event',ev('evt_new','unpaid'))
  check('M06 duplicate event still one journal row',count===1&&db.prepare("SELECT count(*) n FROM stripe_subscription_events WHERE event_id='evt_new'").get().n===1,count)
  // Account ID absent under a brand new account, direct service contract. HTTP separately.
  const {push,pull}=await import('../server/sync.mjs')
  let old;try{old=push(db,'other',{baseRev:0,records:[{coll:'water',id:'old',data:{id:'old',ml:222}}]})}catch(e){old={status:e.status,code:e.code}}
  check('M07 unbound old payload/new account cannot change state',old.status===409&&pull(db,'other',0).records.length===0,{result:old,records:pull(db,'other',0).records.length})
  check('M08 integrity check and FK clean',db.prepare('PRAGMA integrity_check').get().integrity_check==='ok'&&db.prepare('PRAGMA foreign_key_check').all().length===0,null)
  blockPost=true;firstPost=new Promise(r=>seenPost=r)
  const pending=call(a,'checkout',{id:'delete'},'yearly','https://qa.example.invalid')
  await firstPost
  const deleteBusy=await call(b,'delete','delete')
  check('M09 deletion cannot race with held Checkout',!deleteBusy.ok&&deleteBusy.status===409,deleteBusy.status)
  postRelease();const resolved=await pending
  const canceled=await call(b,'delete','delete')
  const locked=db.prepare("SELECT checkout_delete_lock FROM users WHERE id='delete'").get()
  const rejected=await call(a,'checkout',{id:'delete'},'yearly','https://qa.example.invalid')
  check('M10 retry deletion resolves Checkout then prevents new Checkout',resolved.ok&&canceled.ok&&locked.checkout_delete_lock===1&&!rejected.ok&&rejected.status===409,{canceled:canceled.ok,locked:locked.checkout_delete_lock,rejected:rejected.status})
  user('crash');blockPost=true;firstPost=new Promise(r=>seenPost=r)
  const dead=await child()
  void call(dead,'checkout',{id:'crash'},'yearly','https://qa.example.invalid')
  await firstPost
  const beforeCrash=db.prepare("SELECT lock_id FROM stripe_user_locks WHERE user_id='crash'").get()
  const exited=new Promise(r=>dead.once('exit',r));dead.kill();await exited;postRelease()
  db.prepare("UPDATE stripe_user_locks SET acquired_at=0 WHERE user_id='crash'").run()
  const retryCrash=await call(b,'checkout',{id:'crash'},'yearly','https://qa.example.invalid')
  const afterCrash=db.prepare("SELECT lock_id FROM stripe_user_locks WHERE user_id='crash'").get()
  const unknown=db.prepare("SELECT session_id FROM stripe_checkout_attempts WHERE user_id='crash'").get()
  check('M11 crashed worker leaves durable unknown hold, even with old timestamp',!!beforeCrash&&afterCrash?.lock_id===beforeCrash.lock_id&&unknown?.session_id===null&&!retryCrash.ok&&retryCrash.status===409,{holdRetained:afterCrash?.lock_id===beforeCrash?.lock_id,unknown:unknown?.session_id===null,retry:retryCrash.status})
  console.log(JSON.stringify({at:new Date().toISOString(),rows,passed:rows.filter(x=>x.ok).length,total:rows.length,actualStripeRequests:0,actualCharges:0,loopbackPosts:posts,loopbackCanonicalReads:reads}))
  process.exitCode=rows.every(x=>x.ok)?0:1
 }finally{
  postRelease?.();getRelease?.();for(const c of children)c.kill()
  await delay(100);server.closeAllConnections();await new Promise(r=>server.close(r));db.close()
  try{rmSync(dir,{recursive:true,force:true})}catch{}
 }
}
