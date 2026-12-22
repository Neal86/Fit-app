import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDatabase } from './db.mjs'
import { deleteAccountData, deleteAccountAndNotify } from './account-data.mjs'
import { crmSchema, crmCustomer, crmFlush } from './crm-events.mjs'
import { familySchema, familyBoard, changeFamilyBoard } from './family.mjs'
import { operationsSchema } from './operations.mjs'
import { socialSchema } from './social.mjs'
import { challengeSchema } from './challenges.mjs'
import { addFamilyMember, cancelSubscription, entitlement } from './billing.mjs'
import { push, pull } from './sync.mjs'

function setup() {
  const db=openDatabase(':memory:')
  familySchema(db); operationsSchema(db); socialSchema(db); challengeSchema(db)
  for (const id of ['a','b','c']) db.prepare('INSERT INTO users (id,email,pass_hash,salt,created_at) VALUES (?,?,?,?,?)').run(id,`${id}@example.invalid`,'hash','salt',0)
  db.prepare("UPDATE users SET sub_plan='family',sub_status='active',pro_until=? WHERE id='a'").run(Date.now()+86400000)
  return db
}
test('account deletion cascades invites keyed by the deleted email, private content, sessions and unlinks ledger',()=>{
  const db=setup()
  try {
    addFamilyMember(db,{id:'a'},'b@example.invalid')
    changeFamilyBoard(db,{id:'b'},{action:'join'})
    changeFamilyBoard(db,{id:'b'},{action:'add',kind:'shopping',text:'synthetic'})
    db.prepare('INSERT INTO sessions VALUES (?,?,?,?)').run('synthetic','b',0,Date.now()+10000)
    push(db,'b',{accountId:'b',baseRev:0,records:[{coll:'water',id:'w',data:{id:'w',ml:250}}]})
    db.prepare("INSERT INTO payment_receipts(invoice_id,user_id,customer_id,amount,currency,paid_at) VALUES(?,?,?,?,?,?)").run('invoice-b','b','cus-fixture',100,'usd',0)
    db.prepare("INSERT INTO admin_audit(actor_id,action,target_id,detail,ts) VALUES(?,?,?,?,?)").run('a','test','b','fixture',0)
    assert.equal(deleteAccountData(db,'b'),true)
    for(const [table,where] of [['family_members',"email='b@example.invalid'"],['family_consent',"user_id='b'"],['family_board',"author_id='b'"],['sessions',"user_id='b'"],['records',"user_id='b'"]]) assert.equal(db.prepare(`SELECT count(*) n FROM ${table} WHERE ${where}`).get().n,0,table)
    assert.equal(db.prepare("SELECT user_id FROM payment_receipts WHERE invoice_id='invoice-b'").get().user_id,null)
    assert.equal(db.prepare("SELECT target_id FROM admin_audit WHERE action='test'").get().target_id,null)
    db.prepare('INSERT INTO users (id,email,pass_hash,salt,created_at) VALUES (?,?,?,?,?)').run('b2','b@example.invalid','hash','salt',0)
    assert.equal(entitlement(db,{id:'b2'}).pro,false)
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])
  } finally {db.close()}
})
test('unverified and suspended accounts cannot inherit family entitlement or access family board',()=>{
 const db=setup()
 try{
  addFamilyMember(db,{id:'a'},'b@example.invalid')
  db.prepare("UPDATE users SET verified=0 WHERE id='b'").run()
  assert.equal(entitlement(db,{id:'b'}).pro,false)
  assert.throws(()=>familyBoard(db,{id:'b'}),{status:403})
  db.prepare("UPDATE users SET verified=1,suspended=1 WHERE id='b'").run()
  assert.equal(entitlement(db,{id:'b'}).pro,false)
  assert.throws(()=>familyBoard(db,{id:'b'}),{status:403})
  db.prepare("UPDATE users SET suspended=0 WHERE id='b'").run()
  assert.equal(entitlement(db,{id:'b'}).pro,true)
  db.prepare("UPDATE users SET suspended=1 WHERE id='a'").run()
  assert.equal(entitlement(db,{id:'b'}).pro,false)
  assert.throws(()=>familyBoard(db,{id:'b'}),{status:403})
 } finally {db.close()}
})
test('known recurring subscription cancellation failure must not allow account deletion',async()=>{
 const db=setup()
 const names=['STRIPE_SECRET_KEY','STRIPE_PRICE_MONTHLY','STRIPE_PRICE_YEARLY']
 const prior=Object.fromEntries(names.map(n=>[n,process.env[n]]))
 const oldFetch=globalThis.fetch
 try{
  db.prepare("UPDATE users SET sub_id='sub_test_fixture' WHERE id='a'").run()
  for(const n of names) delete process.env[n]
  await assert.rejects(cancelSubscription(db,'a'),{status:503})
  for(const n of names) process.env[n]='sk_test_fixture'
  let called=0
  globalThis.fetch=async()=>{called++;return new Response(JSON.stringify({error:{message:'synthetic failure'}}),{status:503})}
  await assert.rejects(cancelSubscription(db,'a'),{status:502})
  assert.equal(called,1)
  assert.equal(db.prepare("SELECT sub_id FROM users WHERE id='a'").get().sub_id,'sub_test_fixture')
  globalThis.fetch=async()=>new Response(JSON.stringify({id:'sub_test_fixture',status:'canceled'}),{status:200})
  await cancelSubscription(db,'a')
 }finally{
  globalThis.fetch=oldFetch;for(const n of names) if(prior[n]===undefined)delete process.env[n];else process.env[n]=prior[n];db.close()
 }
})
test('same-record offline conflict is atomic; unrelated edits and idempotent replays stay accepted',()=>{
 const db=setup()
 try{
  const food=(id,n)=>({coll:'foodLog',id,data:{id,kcal:n}})
  push(db,'a',{accountId:'a',baseRev:0,records:[food('x',100)]})
  push(db,'a',{accountId:'a',baseRev:1,records:[food('x',200)]})
  assert.throws(()=>push(db,'a',{accountId:'a',baseRev:1,records:[food('unrelated',1),food('x',500)]}),{status:409})
  assert.deepEqual(pull(db,'a',0).records.map(r=>[r.id,r.data.kcal]),[['x',200]])
  push(db,'a',{accountId:'a',baseRev:1,records:[food('y',300)]})
  push(db,'a',{accountId:'a',baseRev:1,records:[food('x',200)]})
  const rev=pull(db,'a',0).rev
  push(db,'a',{accountId:'a',baseRev:rev,records:[{coll:'foodLog',id:'x',data:null}]})
  assert.throws(()=>push(db,'a',{accountId:'a',baseRev:rev,records:[food('x',900)]}),{status:409})
  assert.throws(()=>push(db,'a',{accountId:'a',baseRev:999,records:[food('z',1)]}),{status:409})
  assert.throws(()=>push(db,'a',{accountId:'a',baseRev:-1,records:[food('z',1)]}),{status:400})
  assert.equal(pull(db,'b',0).records.length,0)
 }finally{db.close()}
})

test('legacy unbound protocol permits exact replay only; never insert, mutate or delete',()=>{
 const db=setup()
 try {
  const item=(id,ml)=>({coll:'water',id,data:{id,ml}})
  assert.throws(()=>push(db,'a',{records:[item('fresh',100)]}),{status:409,code:'sync_upgrade_required'})
  assert.equal(push(db,'a',{accountId:'a',baseRev:0,records:[item('fresh',100)]}).rev,1)
  assert.equal(push(db,'a',{records:[{coll:'water',id:'fresh',data:{ml:100,id:'fresh'}}]}).rev,1)
  assert.throws(()=>push(db,'a',{records:[item('new',50),item('fresh',200)]}),{status:409})
  assert.equal(pull(db,'a',0).records.length,1,'mixed batch is atomic')
  assert.throws(()=>push(db,'a',{records:[{coll:'water',id:'fresh',data:null}]}),{status:409})
  const rev=push(db,'a',{accountId:'a',baseRev:1,records:[{coll:'water',id:'fresh',data:null}]}).rev
  assert.throws(()=>push(db,'a',{records:[item('fresh',300)]}),{status:409})
  assert.equal(push(db,'a',{records:[{coll:'water',id:'fresh',data:null}]}).rev,rev)
  assert.throws(()=>push(db,'a',{records:[{coll:'water',id:'never-seen',data:null}]}),{status:409})
  assert.throws(()=>push(db,'a',{baseRev:rev,records:[item('fresh2',400)]}),{status:409,code:'sync_upgrade_required'})
  assert.equal(push(db,'a',{accountId:'a',baseRev:rev,records:[item('fresh2',400)]}).rev,rev+1)
 } finally {db.close()}
})
test('settings use revision, ignore forged device clocks, conflict atomically, and allow explicitly rebased overwrite',()=>{
 const db=setup()
 try{
  const setting=(name,updatedAt)=>({data:{profile:{name},preferences:{},workouts:[],planSource:'generated'},updatedAt})
  const a=push(db,'a',{accountId:'a',baseRev:0,settings:setting('new',Number.MAX_SAFE_INTEGER)})
  const initial=pull(db,'a',0).settings
  assert.ok(initial.updatedAt < Date.now()+2000)
  assert.throws(()=>push(db,'a',{accountId:'a',baseRev:0,settings:setting('stale',Number.MAX_SAFE_INTEGER),records:[{coll:'water',id:'no-write',data:{id:'no-write'}}]}),{status:409})
  assert.equal(pull(db,'a',0).records.length,0)
  assert.throws(()=>push(db,'a',{settings:setting('legacy change',Date.now())}),{status:409})
  assert.equal(push(db,'a',{settings:setting('new',0)}).rev,a.rev)
  const b=push(db,'a',{accountId:'a',baseRev:a.rev,settings:setting('confirmed',1)})
  assert.equal(pull(db,'a',a.rev).settings.data.profile.name,'confirmed')
  assert.equal(b.rev,a.rev+1)
  assert.equal(pull(db,'b',0).settings,undefined)
  assert.throws(()=>push(db,'b',{settings:setting('legacy first',0)}),{status:409,code:'sync_upgrade_required'})
  assert.equal(push(db,'b',{accountId:'b',baseRev:0,settings:setting('confirmed first',0)}).settingsApplied,true)
 }finally{db.close()}
})

test('merged account deletion preserves cascade and emits one pseudonymous CRM withdrawal, no real network',async()=>{
 const db=setup()
 try {
  crmSchema(db)
  const env={CRM_EVENTS_URL:'https://example.invalid/mail-center/events/fit',CRM_EVENT_SECRET:'fixture_only_secret_0123456789abcdef',CRM_MODE:'test'}
  addFamilyMember(db,{id:'a'},'b@example.invalid')
  push(db,'b',{accountId:'b',baseRev:0,records:[{coll:'water',id:'w',data:{id:'w',ml:250}}]})
  assert.equal(deleteAccountAndNotify(db,'b',env),true)
  assert.equal(deleteAccountAndNotify(db,'b',env),false)
  assert.equal(db.prepare("SELECT COUNT(*) n FROM family_members WHERE email='b@example.invalid'").get().n,0)
  assert.equal(db.prepare("SELECT COUNT(*) n FROM records WHERE user_id='b'").get().n,0)
  const rows=db.prepare('SELECT body FROM crm_outbox').all(); assert.equal(rows.length,1)
  const body=JSON.parse(rows[0].body)
  assert.equal(body.type,'withdraw');assert.equal(body.customer,crmCustomer('b'));assert.equal(body.mode,'test')
  assert.deepEqual(Object.keys(body).sort(),['customer','id','mode','time','type'])
  let calls=0
  assert.equal((await crmFlush(db,{env,fetchImpl:async(_u,options)=>{calls++;assert.deepEqual(JSON.parse(options.body),body);return new Response('',{status:200})}})).sent,1)
  assert.equal(calls,1);assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])
  assert.equal(deleteAccountAndNotify(db,'c',{}),true);assert.equal(db.prepare('SELECT COUNT(*) n FROM crm_outbox').get().n,0)
 } finally {db.close()}
})
