/** FIT test-only runner. Never makes real payment mutations.
 * --mock exercises real product billing/ledger code with a strict in-process fake.
 * --sandbox-checklist runs the existing read-only Stripe test preflight, then records
 * operator observations (not automatic certification). No cards, tokens, URLs or secrets recorded.
 */
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { writeFileSync, existsSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
const CASES=[
['T01','Guest/login, monthly Checkout, abandon','monthly 999 USD, cancel URL, no Pro'],
['T02','Test decline and authentication challenge; abort','no Pro or paid invoice; recoverable error'],
['T03','Test monthly Checkout success','test signed event 2xx; A gains Pro, B does not'],
['T04','Annual trial and subsequent attempt','5999/year; seven-day trial only once, no claim without paid invoice; also inspect concurrent attempts'],
['T05','A opens billing Portal','only A customer; exact return; B denied A'],
['T06','Portal end-of-period cancel','cancel flag, retains paid period, disallows after expiry'],
['T07','Undo scheduled cancellation','active and cancel flag false; no duplicate billing'],
['T08','Test clock renewal where supported','paid invoice and extended period; block if unavailable'],
['T09','Renewal decline and recovery','no invoice on failure, policy grace/expiry and recovery'],
['T10','Test refund; cancellation separate','cumulative refund recorded once; refund alone not revocation'],
['T11','Resend signed test events and stale event','no duplicate ledger/entitlement resurrection'],
['T12','Family add/accept/remove and isolation','member gains/loses Pro, other account isolated'],
['T13','Switch account and try Portal','no A access from B; independent customer'],
['T14','Reconcile signed test ledger','gross/refunds/invoices correct; foreign customer ignored'],
['T15','Guest/Pro ad-free; AI and diagnostics opt-out','browser request domains, explicit permissions; native separate'],
['T16','Cancel/expire and cleanup test accounts','cancel failure prevents deletion; success removes account; no production touched']
];
const stagedBaseline='287f02d6b4cc7c9c986b1bad46d2c95bced394f7';
const safeRef=/^[A-Za-z0-9][A-Za-z0-9._-]{2,79}$/;
function result(id,status,evidence){assert(CASES.some(c=>c[0]===id));assert(['operator-pass','operator-fail','blocked','mock-pass'].includes(status));assert(safeRef.test(evidence));return {id,status,evidence}}
function save(path,data){if(existsSync(path))throw Error('output exists: choose a new filename');writeFileSync(path,JSON.stringify(data,null,2)+'\n',{flag:'wx'})}
async function mock(){
  // Clear external destinations before importing application modules; no global network can escape.
  for(const k of Object.keys(process.env))if(/^(STRIPE_|CRM_|REVENUECAT_|SMTP_|MAIL_CENTER_|AI_|OPENROUTER_|PRO_EMAILS|ADMIN_EMAILS|STUDIO_|FIT_STRIPE_SANDBOX)/.test(k))delete process.env[k];
  Object.assign(process.env,{FIT_STRIPE_SANDBOX:'1',STRIPE_SECRET_KEY:'sk_test_fixture',STRIPE_PRICE_MONTHLY:'price_m',STRIPE_PRICE_YEARLY:'price_y',STRIPE_PRICE_FAMILY:'price_f',STRIPE_WEBHOOK_SECRET:'whsec_fixture',STRIPE_PORTAL_CONFIGURATION:'bpc_fixture'});
  const {openDatabase}=await import('../server/db.mjs');const {operationsSchema,recordMoney,moneyReport}=await import('../server/operations.mjs');
  const {familySchema,changeFamilyBoard}=await import('../server/family.mjs');
  const {socialSchema}=await import('../server/social.mjs');const {challengeSchema}=await import('../server/challenges.mjs');
  const {prices,createCheckout,createPortal,handleEvent,verifyWebhook,entitlement,addFamilyMember,removeFamilyMember,cancelSubscription}=await import('../server/billing.mjs');
  const {deleteAccountData}=await import('../server/account-data.mjs');
  const db=openDatabase(':memory:');operationsSchema(db);familySchema(db);socialSchema(db);challengeSchema(db);
  for(const id of ['a','b','c','d','e'])db.prepare('INSERT INTO users(id,email,pass_hash,salt,created_at) VALUES(?,?,?,?,?)').run(id,id+'@example.invalid','hash','salt',0);
  const origin='https://okifit-stage.okimonkey.com',now=Date.now(),sec=Math.floor(now/1000),day=86400,rows=[],calls=[];let seq=0,decline=false,cancelFail=false;
  let subscription={id:'sub_a',customer:'cus_a',status:'active',current_period_end:sec+30*day,metadata:{user_id:'a'},items:{data:[{price:{id:'price_m',recurring:{interval:'month'}}}]}};
  globalThis.fetch=async(url,opt={})=>{
    const u=new URL(url);assert.equal(u.origin,'https://api.stripe.com','non-test provider request');assert.equal(opt.headers.Authorization,'Bearer sk_test_fixture');
    const form=new URLSearchParams(opt.body||'');calls.push({path:u.pathname,method:opt.method,form});
    const reply=(obj,status=200)=>new Response(JSON.stringify(obj),{status});
    if(u.pathname.startsWith('/v1/prices/'))return reply({unit_amount:({price_m:999,price_y:5999,price_f:8999})[u.pathname.split('/').pop()],currency:'usd',livemode:false,active:true});
    if(u.pathname==='/v1/checkout/sessions')return decline?reply({error:{message:'synthetic decline'}},402):reply({id:'cs_'+form.get('client_reference_id'),status:'open',url:'https://checkout.stripe.invalid/test'});
    if(u.pathname==='/v1/billing_portal/sessions')return reply({url:'https://billing.stripe.invalid/test'});
    if(u.pathname.startsWith('/v1/subscriptions/'))return opt.method==='DELETE'?reply(cancelFail?{error:{message:'synthetic failure'}}:{id:u.pathname.split('/').at(-1),status:'canceled'},cancelFail?503:200):reply(subscription);
    throw Error('Unexpected mocked path '+u.pathname);
  };
  const isPro=(id,t=now)=>entitlement(db,{id},t).pro;
  const send=async(type,obj,created=sec+(++seq),id='evt_fixture_'+seq)=>{
    const raw=JSON.stringify({id,type,created,livemode:false,data:{object:obj}});
    const sig=createHmac('sha256','whsec_fixture').update(sec+'.'+raw).digest('hex');
    const event=verifyWebhook(raw,'t='+sec+',v1='+sig,'whsec_fixture',now);
    await handleEvent(db,event);recordMoney(db,event);
  };
  const change=(x={})=>({...subscription,...x});
  const test=async(id,fn,label='application-code-mock')=>{await fn();rows.push(result(id,'mock-pass',label));console.log(id,'PASS',label)};
  try{
    await test('T01',async()=>{assert.equal((await prices()).monthly.amount,999);await createCheckout(db,{id:'a'},'monthly',origin);let f=calls.at(-1).form;assert.equal(f.get('line_items[0][price]'),'price_m');assert.equal(f.get('cancel_url'),origin+'/pro?checkout=cancel');assert(!isPro('a'))});
    await test('T02',async()=>{decline=true;await assert.rejects(createCheckout(db,{id:'e'},'monthly',origin));decline=false;assert(!isPro('e'));assert.equal(db.prepare('SELECT count(*) n FROM payment_receipts').get().n,0)},'provider-error-mock-not-3DS');
    await test('T03',async()=>{await send('checkout.session.completed',{id:'cs_a',mode:'subscription',client_reference_id:'a',customer:'cus_a',subscription:'sub_a'});assert(isPro('a'));assert(!isPro('b'))});
    await test('T04',async()=>{await createCheckout(db,{id:'c'},'yearly',origin);assert.equal(calls.at(-1).form.get('subscription_data[trial_period_days]'),'7');let c={id:'sub_c',customer:'cus_c',status:'trialing',trial_end:sec+7*day,current_period_end:sec+7*day,metadata:{user_id:'c',checkout_attempt:db.prepare('SELECT attempt_id FROM stripe_checkout_attempts WHERE user_id=?').get('c').attempt_id},items:{data:[{price:{id:'price_y',recurring:{interval:'year'}}}]}};await send('customer.subscription.created',c);await assert.rejects(createCheckout(db,{id:'c'},'yearly',origin),{status:409});await send('customer.subscription.deleted',{...c,status:'canceled'});await createCheckout(db,{id:'c'},'yearly',origin);assert.equal(calls.at(-1).form.has('subscription_data[trial_period_days]'),false);assert.equal(db.prepare('SELECT count(*) n FROM payment_receipts').get().n,0)},'sequential-trial-mock');
    await test('T05',async()=>{await createPortal(db,{id:'a'},origin);assert.equal(calls.at(-1).form.get('customer'),'cus_a');assert.equal(calls.at(-1).form.get('return_url'),origin+'/profile');await assert.rejects(createPortal(db,{id:'b'},origin),{status:400})});
    await test('T06',async()=>{await send('customer.subscription.updated',change({cancel_at_period_end:true}));assert(entitlement(db,{id:'a'},now).cancelAtPeriodEnd);assert(isPro('a'));assert(!isPro('a',(sec+30*day+1)*1000))});
    await test('T07',async()=>{await send('customer.subscription.updated',change({cancel_at_period_end:false}));assert(isPro('a'));assert(!entitlement(db,{id:'a'},now).cancelAtPeriodEnd)});
    await test('T08',async()=>{await send('invoice.paid',{id:'in_a',customer:'cus_a',amount_paid:999,currency:'usd',paid:true});subscription=change({current_period_end:sec+60*day});await send('customer.subscription.updated',subscription);assert(isPro('a',(sec+35*day)*1000));assert.equal(db.prepare('SELECT amount FROM payment_receipts WHERE invoice_id=?').get('in_a').amount,999)});
    await test('T09',async()=>{await send('invoice.payment_failed',{id:'in_failed',customer:'cus_a',amount_paid:0,currency:'usd',paid:false});assert.equal(db.prepare('SELECT count(*) n FROM payment_receipts').get().n,1);await send('customer.subscription.updated',change({status:'past_due',current_period_end:sec+30*day}));assert(isPro('a',(sec+32*day)*1000));assert(!isPro('a',(sec+34*day)*1000));await send('customer.subscription.updated',subscription);assert(isPro('a'))});
    await test('T10',async()=>{await send('charge.refunded',{id:'ch_a',customer:'cus_a',amount_refunded:250,currency:'usd'});await send('charge.refunded',{id:'ch_a',customer:'cus_a',amount_refunded:250,currency:'usd'});assert.equal(db.prepare('SELECT amount FROM payment_refunds WHERE charge_id=?').get('ch_a').amount,250);assert(isPro('a'))});
    await test('T11',async()=>{let n=sec+seq+1;await send('customer.subscription.deleted',change({status:'canceled'}),n,'evt_terminal');await send('customer.subscription.updated',change({status:'active'}),n-1,'evt_older');await send('customer.subscription.deleted',change({status:'canceled'}),n,'evt_terminal');await send('invoice.paid',{id:'in_a',customer:'cus_a',amount_paid:999,currency:'usd',paid:true});assert(!isPro('a'));assert.equal(db.prepare('SELECT count(*) n FROM payment_receipts').get().n,1)});
    await test('T12',async()=>{await send('customer.subscription.created',{id:'sub_d',customer:'cus_d',status:'active',current_period_end:sec+day,metadata:{user_id:'d'},items:{data:[{price:{id:'price_f',recurring:{interval:'year'}}}]}});addFamilyMember(db,{id:'d'},'b@example.invalid');changeFamilyBoard(db,{id:'b'},{action:'join'});assert(isPro('b'));assert(!isPro('e'));removeFamilyMember(db,{id:'d'},'b@example.invalid');assert(!isPro('b'))});
    await test('T13',async()=>{await assert.rejects(createPortal(db,{id:'b'},origin),{status:400});await createPortal(db,{id:'d'},origin);assert.equal(calls.at(-1).form.get('customer'),'cus_d');assert.notEqual(calls.at(-1).form.get('customer'),'cus_a')});
    await test('T14',async()=>{await send('invoice.paid',{id:'in_foreign',customer:'cus_other',currency:'usd',amount_paid:9999,paid:true});assert.deepEqual(moneyReport(db).currencies,[{currency:'usd',gross:999,refunds:250,invoices:1}])});
    await test('T15',async()=>{assert.throws(()=>result('T15','operator-pass','https://secret.invalid'));assert.throws(()=>result('T15','auto-pass','fixture'));assert.equal(result('T15','blocked','native-traffic-pending').status,'blocked')},'checklist-evidence-guard-only');
    await test('T16',async()=>{cancelFail=true;await assert.rejects(cancelSubscription(db,'d'));assert(db.prepare('SELECT id FROM users WHERE id=?').get('d'));cancelFail=false;await cancelSubscription(db,'d');assert(deleteAccountData(db,'d'));assert(!db.prepare('SELECT id FROM users WHERE id=?').get('d'));assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])});
    assert.equal(rows.length,16);return {mode:'mock',historicalStageReference:stagedBaseline,actualStripeRequests:0,realPayments:0,rows,fixtureOnly:true}
  }finally{db.close()}
}
async function checklist(path){
  const stage=process.env.APP_URL;
  const {sandboxOrigin,assertTestKey}=await import('../server/stripe-sandbox.mjs');
  assert.equal(sandboxOrigin(stage),new URL(stage).origin);assertTestKey(process.env.STRIPE_SECRET_KEY);
  for(const k of ['CRM_EVENTS_URL','CRM_EVENT_SECRET','CRM_MODE'])assert(!process.env[k],k+' must be unset');
  if(existsSync(path))throw Error('output exists');
  const pre=spawnSync(process.execPath,['scripts/stripe-sandbox-preflight.mjs','--check-api'],{stdio:'inherit'});
  if(pre.status!==0)throw Error('read-only preflight did not pass');
  const rl=createInterface({input:process.stdin,output:process.stdout});
  const rows=[];
  try{
    if((await rl.question('Confirm test dashboard, isolated empty volume, synthetic users, no live card; type TEST-ONLY: ')).trim()!=='TEST-ONLY')throw Error('operator did not confirm');
    for(const [id,action,evidence] of CASES){
      console.log(id,action,'Expected:',evidence);
      let v=(await rl.question('Record p=operator pass, f=fail, b=blocked: ')).trim();
      if(!['p','f','b'].includes(v))v='b';
      let ref=(await rl.question('Redacted local evidence basename (no token, URL, test card or PII): ')).trim();
      if(!safeRef.test(ref)){v='b';ref='evidence-missing'}
      rows.push(result(id,({p:'operator-pass',f:'operator-fail',b:'blocked'})[v],ref));
    }
  }finally{
    rl.close();
    save(path,{mode:'operator-guided-test-only',origin:stage,rows,complete:rows.length===16,automatedProviderProof:'GET-only preflight',realPaymentMutationsByScript:0});
  }
  if(rows.some(r=>r.status!=='operator-pass')||rows.length!==16)process.exitCode=2;
}
if(process.argv.includes('--mock')){
 const r=await mock();console.log(JSON.stringify(r,null,2));const i=process.argv.indexOf('--out');if(i>=0)save(process.argv[i+1],r)
}else if(process.argv.includes('--sandbox-checklist')){
 const i=process.argv.indexOf('--out');if(i<0)throw Error('--out required');await checklist(process.argv[i+1]);
}else{console.log('Usage: node scripts/stripe-t01-t16.mjs --mock [--out file.json] OR --sandbox-checklist --out file.json');process.exitCode=2}
