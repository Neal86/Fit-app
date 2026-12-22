import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
for(const k of Object.keys(process.env))if(/^(STRIPE_|CRM_|REVENUECAT_|SMTP_|MAIL_CENTER_|AI_|OPENROUTER_|PRO_EMAILS|ADMIN_EMAILS|STUDIO_|FIT_STRIPE_SANDBOX)/.test(k))delete process.env[k]
Object.assign(process.env,{STRIPE_SECRET_KEY:'sk_test_fixture',STRIPE_PRICE_MONTHLY:'price_m',STRIPE_PRICE_YEARLY:'price_y',STRIPE_PRICE_FAMILY:'price_f',STRIPE_WEBHOOK_SECRET:'whsec_fixture',FIT_STRIPE_SANDBOX:'1'})
const {openDatabase}=await import('./db.mjs')
const {createCheckout,cancelSubscription,handleEvent,verifyWebhook,entitlement}=await import('./billing.mjs')
const {crmSchema,crmEmit,crmFlush,crmCustomer}=await import('./crm-events.mjs')
const {operationsSchema,recordMoney}=await import('./operations.mjs')
const {deleteAccountAndNotify}=await import('./account-data.mjs')
const {push,pull}=await import('./sync.mjs')
const e={CRM_EVENTS_URL:'https://crm.example.invalid/mail-center/events/fit',CRM_EVENT_SECRET:'test-only-00112233445566778899abcdef',CRM_MODE:'test'}
const origin='https://okifit-qa.example.invalid',sec=Math.floor(Date.now()/1000)
let calls=[],provider=new Map(),sessions=new Map()
const oldFetch=globalThis.fetch
globalThis.fetch=async(url,opts={})=>{
 const u=new URL(url);assert.equal(u.origin,'https://api.stripe.com');assert.equal(opts.headers.Authorization,'Bearer sk_test_fixture')
 calls.push({method:opts.method,path:u.pathname});let result
 if(u.pathname==='/v1/checkout/sessions'&&opts.method==='POST'){
  const form=new URLSearchParams(opts.body),id='cs_fixture_'+calls.length
  result={id,status:'open',url:'https://checkout.example.invalid/'+id,metadata:{checkout_attempt:form.get('metadata[checkout_attempt]'),user_id:form.get('metadata[user_id]')}};sessions.set(id,result)
 }else if(u.pathname.startsWith('/v1/subscriptions/')){
  const id=u.pathname.split('/').at(-1);result=provider.get(id);assert(result,'unexpected subscription '+id)
  if(opts.method==='DELETE'){result={...result,status:'canceled'};provider.set(id,result)}
 }else if(u.pathname.startsWith('/v1/checkout/sessions/')){
  const id=u.pathname.split('/')[4];result=sessions.get(id);assert(result)
  if(opts.method==='POST'){result={...result,status:'expired'};sessions.set(id,result)}
 }else throw Error('Unexpected provider route')
 return new Response(JSON.stringify(result),{status:200})
}
function fixture(){
 calls=[];provider=new Map();sessions=new Map()
 const db=openDatabase(':memory:');operationsSchema(db);crmSchema(db)
 for(const id of ['a','b'])db.prepare('INSERT INTO users(id,email,pass_hash,salt,created_at) VALUES(?,?,?,?,?)').run(id,id+'@example.invalid','hash','salt',0)
 return db
}
const sub=(id,user,customer,status='active',period=sec+86400)=>({id,customer,status,current_period_end:period,metadata:{user_id:user},items:{data:[{price:{id:'price_y',recurring:{interval:'year'}}}]}})
function ev(id,type,obj,created=sec){const raw=JSON.stringify({id,type,created,livemode:false,data:{object:obj}}),t=Math.floor(Date.now()/1000),sig=createHmac('sha256','whsec_fixture').update(t+'.'+raw).digest('hex');return verifyWebhook(raw,'t='+t+',v1='+sig,'whsec_fixture')}
const send=(db,id,type,obj,created)=>handleEvent(db,ev(id,type,obj,created))
const user=(db,id='a')=>db.prepare('SELECT * FROM users WHERE id=?').get(id)
const attempt=(db,id='a')=>db.prepare('SELECT * FROM stripe_checkout_attempts WHERE user_id=?').get(id)
test('P01 past_due grace expired and unpaid/incomplete/paused subscription cannot open second checkout',async()=>{
 const db=fixture();try{
  for(const status of ['past_due','unpaid','incomplete','paused']){
   db.prepare('UPDATE users SET sub_id=?,sub_status=?,pro_until=0 WHERE id=?').run('sub_existing',status,'a')
   await assert.rejects(createCheckout(db,{id:'a'},'yearly',origin),{status:409},status)
  }
  assert.equal(calls.length,0)
 }finally{db.close()}
})
test('P02 same-second unordered nonterminal update uses current provider state, not last delivery',async()=>{
 const db=fixture();try{
  const a=sub('sub_a','a','cus_a');await send(db,'evt_start','customer.subscription.created',a,sec-1)
  const canonical={...a,status:'unpaid',current_period_end:sec};provider.set(a.id,canonical)
  await send(db,'evt_unpaid','customer.subscription.updated',canonical,sec)
  await send(db,'evt_stale','customer.subscription.updated',a,sec)
  assert.equal(user(db).sub_status,'unpaid');assert.equal(entitlement(db,{id:'a'}).pro,false)
  await send(db,'evt_stale','customer.subscription.updated',a,sec)
  assert.equal(db.prepare('SELECT count(*) n FROM stripe_subscription_events WHERE event_id=?').get('evt_stale').n,1)
 }finally{db.close()}
})
test('P03 cross-customer metadata mismatch and unexpected different active subscription cannot overwrite bound account',async()=>{
 const db=fixture();try{
 const a=sub('sub_a','a','cus_a'),b=sub('sub_b','b','cus_b');await send(db,'evt_a','customer.subscription.created',a,sec-2);await send(db,'evt_b','customer.subscription.created',b,sec-2)
 await send(db,'evt_mismatch','customer.subscription.created',sub('sub_wrong','a','cus_b'),sec-1)
 assert.equal(user(db).sub_id,'sub_a');assert.equal(user(db).stripe_customer_id,'cus_a')
 await send(db,'evt_unknown','customer.subscription.created',sub('sub_unexpected','a','cus_a'),sec)
 assert.equal(user(db).sub_id,'sub_a');assert.equal(user(db,'b').sub_id,'sub_b')
 }finally{db.close()}
})
test('P04 unpaid/incomplete/paused subscriptions must be cancelled before deletion, provider response verified',async()=>{
 const db=fixture();try{
 for(const status of ['unpaid','incomplete','paused']){
  const s=sub('sub_'+status,'a','cus_a',status);provider.set(s.id,s)
  db.prepare('UPDATE users SET sub_id=?,sub_status=?,stripe_customer_id=?,checkout_delete_lock=0 WHERE id=?').run(s.id,status,'cus_a','a')
  await cancelSubscription(db,'a');assert.equal(provider.get(s.id).status,'canceled',status)
  assert.equal(user(db).checkout_delete_lock,1)
 }
 assert.equal(calls.filter(c=>c.method==='DELETE').length,3)
 }finally{db.close()}
})
test('P05 expired checkout with mismatched stale webhook cannot release newer reservation',async()=>{
 const db=fixture();try{
 await createCheckout(db,{id:'a'},'yearly',origin);const old=attempt(db);sessions.get(old.session_id).status='expired'
 await createCheckout(db,{id:'a'},'family',origin);const current=attempt(db);assert.notEqual(old.attempt_id,current.attempt_id)
 await send(db,'evt_exp_old','checkout.session.expired',{id:old.session_id,mode:'subscription',status:'expired',client_reference_id:'a',metadata:{user_id:'a',checkout_attempt:old.attempt_id}},sec)
 assert.equal(attempt(db).attempt_id,current.attempt_id)
 sessions.get(current.session_id).status='expired'
 await send(db,'evt_exp_new','checkout.session.expired',{id:current.session_id,mode:'subscription',status:'expired',client_reference_id:'a',metadata:{user_id:'a',checkout_attempt:current.attempt_id}},sec)
 assert.equal(attempt(db),undefined)
 }finally{db.close()}
})
test('P06 invoice receipt first observation and cumulative refund delta are exactly once even after outbox drains',async()=>{
 const db=fixture();try{
 db.prepare('UPDATE users SET stripe_customer_id=? WHERE id=?').run('cus_a','a')
 const inv=ev('evt_inv','invoice.paid',{id:'in_1',customer:'cus_a',amount_paid:1000,currency:'usd',paid:true})
 const first=recordMoney(db,inv);assert.equal(first?.cents,1000)
 const replay=recordMoney(db,{...inv,id:'evt_inv_copy'});assert.equal(replay,undefined)
 const a=recordMoney(db,ev('evt_ref_1','charge.refunded',{id:'ch_1',customer:'cus_a',amount_refunded:300,currency:'usd'}));assert.equal(a?.cents,300)
 const b=recordMoney(db,ev('evt_ref_2','charge.refunded',{id:'ch_1',customer:'cus_a',amount_refunded:700,currency:'usd'}));assert.equal(b?.cents,400)
 assert.equal(recordMoney(db,ev('evt_ref_old','charge.refunded',{id:'ch_1',customer:'cus_a',amount_refunded:100,currency:'usd'})),undefined)
 assert.equal(db.prepare('SELECT amount FROM payment_refunds WHERE charge_id=?').get('ch_1').amount,700)
 }finally{db.close()}
})
test('S01 two-device same-field revision conflict, explicit new-revision resolution and independent record survive',()=>{
 const db=fixture();try{
  const settings=name=>({data:{profile:{name},preferences:{},workouts:[],planSource:'generated'},updatedAt:9e15})
  const rec=(id,kcal)=>({coll:'foodLog',id,data:{id,kcal}})
  push(db,'a',{accountId:'a',baseRev:0,settings:settings('initial'),records:[rec('x',10)]});const v=pull(db,'a',0).rev
  push(db,'a',{accountId:'a',baseRev:v,settings:settings('A'),records:[rec('x',20)]})
  assert.throws(()=>push(db,'a',{accountId:'a',baseRev:v,settings:settings('B'),records:[rec('x',30)]}),{status:409})
  push(db,'a',{accountId:'a',baseRev:v,records:[rec('independent',40)]})
  assert.equal(pull(db,'a',0).settings.data.profile.name,'A')
  const latest=pull(db,'a',0).rev;push(db,'a',{accountId:'a',baseRev:latest,settings:settings('B'),records:[rec('x',30)]})
  assert.deepEqual(pull(db,'a',0).records.map(x=>[x.id,x.data.kcal]).sort(),[['independent',40],['x',30]])
  assert.equal(pull(db,'b',0).records.length,0)
 }finally{db.close()}
})
test('S02 delayed push after deletion denied with 401, no recreated records',()=>{
 const db=fixture();try{
  push(db,'a',{accountId:'a',baseRev:0,records:[{coll:'foodLog',id:'x',data:{id:'x',kcal:10}}]});deleteAccountAndNotify(db,'a',e)
  assert.throws(()=>push(db,'a',{accountId:'a',baseRev:1,records:[{coll:'foodLog',id:'offline',data:{id:'offline',kcal:99}}]}),{status:401})
  assert.equal(db.prepare("SELECT COUNT(*) n FROM records WHERE user_id='a'").get().n,0)
 }finally{db.close()}
})
test('C01 deletion purges queued nonfinancial activity, retains payment/withdraw and unrelated accounts',async()=>{
 const db=fixture();try{
 crmEmit(db,'login','a',{key:'day'},e);crmEmit(db,'signup','a',{key:'one'},e);crmEmit(db,'order','a',{key:'inv/a',currency:'USD',cents:100,payment:'in_a'},e);crmEmit(db,'login','b',{key:'day'},e)
 assert.equal(deleteAccountAndNotify(db,'a',e),true)
 const queued=db.prepare('SELECT body FROM crm_outbox').all().map(x=>JSON.parse(x.body))
 assert.deepEqual(queued.filter(r=>r.customer===crmCustomer('a')).map(r=>r.type).sort(),['order','withdraw'])
 assert.equal(queued.filter(r=>r.customer===crmCustomer('b')).length,1)
 const sent=[];await crmFlush(db,{env:e,fetchImpl:async(_url,opts)=>{sent.push(JSON.parse(opts.body));return {status:200}}})
 assert.deepEqual(sent.filter(r=>r.customer===crmCustomer('a')).map(r=>r.type).sort(),['order','withdraw'])
 }finally{db.close()}
})
test('P07 completed checkout with linked incomplete sub must cancel; mismatched session fails closed',async()=>{
 const db=fixture();try{
  await createCheckout(db,{id:'a'},'yearly',origin);const p=attempt(db)
  const v={...sub('sub_pending','a','cus_a','incomplete'),metadata:{user_id:'a',checkout_attempt:p.attempt_id}}
  provider.set(v.id,v);sessions.set(p.session_id,{...sessions.get(p.session_id),status:'complete',subscription:'sub_wrong'})
  await send(db,'evt_sub_pending','customer.subscription.created',v,sec)
  assert(attempt(db));await assert.rejects(cancelSubscription(db,'a'),{status:409})
  assert.equal(user(db).checkout_delete_lock,0);assert.equal(provider.get(v.id).status,'incomplete')
  sessions.set(p.session_id,{...sessions.get(p.session_id),subscription:v.id})
  await cancelSubscription(db,'a');assert.equal(provider.get(v.id).status,'canceled')
  await assert.rejects(createCheckout(db,{id:'a'},'family',origin),{status:409})
  deleteAccountAndNotify(db,'a',e);assert.equal(attempt(db),undefined)
 }finally{db.close()}
})
test('C02 queued activity purged during in-flight send is skipped; withdrawal follows',async()=>{
 const db=fixture();try{
  crmEmit(db,'login','b',{key:'day'},e);crmEmit(db,'login','a',{key:'day'},e)
  const sent=[]
  await crmFlush(db,{env:e,fetchImpl:async(_url,opts)=>{const row=JSON.parse(opts.body);sent.push(row);if(row.customer===crmCustomer('b'))deleteAccountAndNotify(db,'a',e);return {status:200}}})
  await crmFlush(db,{env:e,fetchImpl:async(_url,opts)=>{sent.push(JSON.parse(opts.body));return {status:200}}})
  assert.deepEqual(sent.filter(x=>x.customer===crmCustomer('a')).map(x=>x.type),['withdraw'])
 }finally{db.close()}
})
test.after(()=>{globalThis.fetch=oldFetch;console.log('mock Stripe only, actual provider requests=0; synthetic SQLite only')})
