import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createHmac } from 'node:crypto'
for(const k of Object.keys(process.env))if(/^(STRIPE_|CRM_|REVENUECAT_|SMTP_|MAIL_CENTER_|AI_|OPENROUTER_|PRO_EMAILS|ADMIN_EMAILS|STUDIO_|FIT_STRIPE_SANDBOX)/.test(k))delete process.env[k]
Object.assign(process.env,{STRIPE_SECRET_KEY:'sk_test_fixture',STRIPE_PRICE_MONTHLY:'price_m',STRIPE_PRICE_YEARLY:'price_y',STRIPE_PRICE_FAMILY:'price_f',STRIPE_WEBHOOK_SECRET:'whsec_fixture',FIT_STRIPE_SANDBOX:'1'})
const { openDatabase }=await import('./db.mjs')
const { operationsSchema,recordMoney }=await import('./operations.mjs')
const { createCheckout,handleEvent,verifyWebhook,entitlement,cancelSubscription }=await import('./billing.mjs')
const origin='https://okifit-qa.example.invalid'
const reply=(obj,status=200)=>new Response(JSON.stringify(obj),{status})
const day=86400000
const dir=mkdtempSync(join(tmpdir(),'fit-checkout-'))
const file=join(dir,'test.sqlite')
let db=openDatabase(file);operationsSchema(db)
for(const id of ['a','b','c','d','e','f'])db.prepare('INSERT INTO users(id,email,pass_hash,salt,created_at) VALUES(?,?,?,?,?)').run(id,id+'@example.invalid','hash','salt',0)
const calls=[], keys=new Map(), sessions=new Map(),subs=new Map()
let seq=0,loseReply=false,pause
const realFetch=globalThis.fetch
globalThis.fetch=async(url,opts={})=>{
  const u=new URL(url);assert.equal(u.origin,'https://api.stripe.com');assert.equal(opts.headers.Authorization,'Bearer sk_test_fixture')
  const form=new URLSearchParams(opts.body||'');const key=opts.headers['Idempotency-Key'];calls.push({path:u.pathname,method:opts.method,form,key})
  if(u.pathname==='/v1/checkout/sessions'&&opts.method==='POST'){
    assert(key,'provider creation requires idempotency key')
    const existing=keys.get(key)
    if(existing){assert.equal(existing.params,form.toString());return reply(sessions.get(existing.id))}
    const id='cs_fixture_'+(++seq),session={id,url:'https://checkout.example.invalid/'+id,status:'open',metadata:{checkout_attempt:form.get('metadata[checkout_attempt]'),user_id:form.get('metadata[user_id]')}}
    keys.set(key,{params:form.toString(),id});sessions.set(id,session)
    if(pause)await pause
    if(loseReply){loseReply=false;throw Error('lost provider response after creation')}
    return reply(session)
  }
  const m=u.pathname.match(/^\/v1\/checkout\/sessions\/([^/]+)(\/expire)?$/)
  if(m){const sess=sessions.get(m[1]);assert(sess);if(m[2])sess.status='expired';return reply(sess)}
  if(u.pathname.startsWith('/v1/subscriptions/'))return reply(subs.get(u.pathname.split('/').at(-1))||{})
  throw Error('unexpected mock route '+u.pathname)
}
const postCount=()=>calls.filter(x=>x.path==='/v1/checkout/sessions'&&x.method==='POST').length
const attempt=id=>db.prepare('SELECT * FROM stripe_checkout_attempts WHERE user_id=?').get(id)
const send=async(type,obj,created,id)=>{
  const raw=JSON.stringify({id,type,created,livemode:false,data:{object:obj}}), t=Math.floor(Date.now()/1000)
  const sig=createHmac('sha256','whsec_fixture').update(t+'.'+raw).digest('hex')
  const e=verifyWebhook(raw,'t='+t+',v1='+sig,'whsec_fixture');await handleEvent(db,e);recordMoney(db,e)
}
test('T04 two connections concurrent yearly/family Checkout: one provider session, one trial; same session resumed; signed event consumes trial',async()=>{
  let release;pause=new Promise(r=>{release=r});const start=postCount()
  const first=createCheckout(db,{id:'a'},'yearly',origin)
  const db2=openDatabase(file)
  try{
    await assert.rejects(createCheckout(db2,{id:'a'},'family',origin),{status:409})
    assert.equal(postCount()-start,1)
    release();pause=null
    const url=await first
    assert.equal(await createCheckout(db2,{id:'a'},'yearly',origin),url)
    assert.equal(postCount()-start,1)
    await assert.rejects(createCheckout(db2,{id:'a'},'family',origin),{status:409})
    const current=attempt('a');assert.equal(calls.find(c=>c.key===current.attempt_id).form.get('subscription_data[trial_period_days]'),'7')
    const sec=Math.floor(Date.now()/1000),sub={id:'sub_a',customer:'cus_a',status:'trialing',trial_end:sec+7*86400,current_period_end:sec+7*86400,metadata:{user_id:'a',checkout_attempt:current.attempt_id},items:{data:[{price:{id:'price_y',recurring:{interval:'year'}}}]}}
    await send('customer.subscription.created',sub,sec,'evt-a-trial');assert.equal(attempt('a'),undefined);assert(entitlement(db,{id:'a'}).pro)
    assert.equal(entitlement(db,{id:'a'}).trialAvailable,false)
    await assert.rejects(createCheckout(db,{id:'a'},'yearly',origin),{status:409})
    await send('customer.subscription.deleted',{...sub,status:'canceled'},sec+1,'evt-a-end')
    await createCheckout(db,{id:'a'},'yearly',origin);assert.equal(calls.at(-1).form.has('subscription_data[trial_period_days]'),false)
  }finally{release();pause=null;db2.close()}
})
test('T04 provider accepted but response lost: restarted process reuses persisted exact key and params, no second session; other plan denied',async()=>{
  loseReply=true
  await assert.rejects(createCheckout(db,{id:'b'},'yearly',origin))
  const pending=attempt('b');assert(pending&&!pending.session_id)
  const providerCount=keys.size;db.close();db=openDatabase(file)
  await assert.rejects(createCheckout(db,{id:'b'},'family',origin),{status:409})
  await createCheckout(db,{id:'b'},'yearly',origin)
  assert.equal(keys.size,providerCount);assert.equal(attempt('b').attempt_id,pending.attempt_id)
  assert.equal(calls.filter(c=>c.key===pending.attempt_id).length,2)
})
test('T04 expired state must be confirmed by provider; account deletion locks checkout until confirmed expire, unknown result fails closed',async()=>{
  await createCheckout(db,{id:'c'},'yearly',origin);const old=attempt('c')
  sessions.get(old.session_id).status='expired'
  await createCheckout(db,{id:'c'},'family',origin);assert.notEqual(attempt('c').attempt_id,old.attempt_id)
  const pending=attempt('c');await cancelSubscription(db,'c');assert.equal(sessions.get(pending.session_id).status,'expired')
  await assert.rejects(createCheckout(db,{id:'c'},'yearly',origin),{status:409})
  db.prepare('DELETE FROM users WHERE id=?').run('c');assert.equal(attempt('c'),undefined)
  loseReply=true;await assert.rejects(createCheckout(db,{id:'d'},'yearly',origin));await assert.rejects(cancelSubscription(db,'d'),{status:409});assert(attempt('d'))
  assert.equal(db.prepare('SELECT checkout_delete_lock FROM users WHERE id=?').get('d').checkout_delete_lock,0)
})
test('T08 synthetic clock advances across trial, renewal, duplicate invoice, past_due grace, cancellation and stale events; not Stripe Test Clock',async()=>{
  const original=Date.now, t0=Math.floor(original()/1000)*1000;let clock=t0;Date.now=()=>clock
  try{
    const sub={id:'sub_e',customer:'cus_e',status:'trialing',trial_end:(t0+7*day)/1000,current_period_end:(t0+7*day)/1000,metadata:{user_id:'e'},items:{data:[{price:{id:'price_y',recurring:{interval:'year'}}}]}}
    await send('customer.subscription.created',sub,clock/1000,'evt-e-start')
    assert(entitlement(db,{id:'e'}).pro)
    clock=t0+7*day+1000;assert(!entitlement(db,{id:'e'}).pro)
    const renewed={...sub,status:'active',trial_end:sub.trial_end,current_period_end:(t0+372*day)/1000}
    await send('customer.subscription.updated',renewed,clock/1000,'evt-e-renew')
    const invoice={id:'in_e',customer:'cus_e',amount_paid:5999,currency:'usd',paid:true}
    await send('invoice.paid',invoice,clock/1000,'evt-e-paid')
    await send('invoice.paid',invoice,clock/1000,'evt-e-paid-replay')
    assert(entitlement(db,{id:'e'}).pro)
    assert.equal(db.prepare('SELECT count(*) n FROM payment_receipts WHERE invoice_id=?').get('in_e').n,1)
    clock=t0+372*day+1000
    await send('customer.subscription.updated',{...renewed,status:'past_due'},clock/1000,'evt-e-due')
    assert(entitlement(db,{id:'e'}).pro);clock=t0+376*day;assert(!entitlement(db,{id:'e'}).pro)
    await send('customer.subscription.deleted',{...renewed,status:'canceled'},clock/1000,'evt-e-end')
    await send('customer.subscription.updated',renewed,clock/1000-100,'evt-e-stale')
    assert(!entitlement(db,{id:'e'}).pro);assert(!entitlement(db,{id:'f'}).pro)
    assert.equal(db.prepare('SELECT count(*) n FROM payment_receipts WHERE invoice_id=?').get('in_e').n,1)
  }finally{Date.now=original}
})
test('public privacy policy contains one Chinese retention paragraph and bilingual pending checkout disclosure',()=>{
 const html=readFileSync(new URL('../public/privacypolicy.html',import.meta.url),'utf8')
 assert(!html.includes("</p>','<p>"));assert(!html.includes('可随时导出全部数据。'))
 assert(html.includes('尚未确认的网页结账')&&html.includes('unresolved web Checkout attempt'))
 assert(html.includes('OkiFit 不保存银行卡号码')&&html.includes('No card number is stored'))
})
test.after(()=>{console.log(JSON.stringify({provider:'in-process-mock',actualStripeRequests:0,realCharges:0,mockCreates:keys.size,providerCalls:calls.length}));globalThis.fetch=realFetch;db.close();rmSync(dir,{recursive:true,force:true})})
