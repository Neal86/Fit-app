import { test } from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {openDatabase} from './db.mjs'
import {readPaymentHolds,classifyHold} from '../scripts/payment-reconcile-readonly.mjs'
// Synthetic rehearsal only: no provider calls, no production file argument.
test('orphan / unknown checkout operation sheet: read-only inspection, stale CAS refusal, rollback then verified synthetic recovery',()=>{
 const dir=mkdtempSync(join(tmpdir(),'fit-reconcile-2219-')),file=join(dir,'synthetic.sqlite'),db=openDatabase(file)
 try{
  for(const id of ['unknown','expired','delete'])db.prepare('INSERT INTO users(id,email,pass_hash,salt,created_at) VALUES(?,?,?,?,?)').run(id,id+'@example.invalid','fixture','fixture',0)
  db.prepare("UPDATE users SET checkout_delete_lock=1,sub_id='sub_terminal',sub_status='canceled' WHERE id='delete'").run()
  const insert=db.prepare('INSERT INTO stripe_checkout_attempts(user_id,attempt_id,plan,origin,request_json,created_at,session_id) VALUES(?,?,?,?,?,?,?)')
  insert.run('unknown','attempt_unknown','yearly','https://example.invalid','{}',1,null)
  insert.run('expired','attempt_expired','yearly','https://example.invalid','{}',2,'cs_expired')
  db.prepare("INSERT INTO stripe_user_locks VALUES('expired','lock_exact','checkout',3)").run()
  const ro=new DatabaseSync(file,{readOnly:true});ro.exec('PRAGMA query_only=ON; BEGIN')
  const holds=readPaymentHolds(ro)
  const by=Object.fromEntries(holds.map(r=>[r.account_id,r]))
  assert.equal(classifyHold(by.unknown),'UNKNOWN_CHECKOUT_DO_NOT_CLEAR')
  assert.equal(classifyHold(by.expired),'STOP_WORKERS_VERIFY_PROVIDER_BEFORE_RELEASING_ORPHAN')
  assert.equal(classifyHold(by.delete),'VERIFY_TERMINAL_SUBSCRIPTION_AND_ACCOUNT_EXISTS')
  assert.throws(()=>ro.prepare('DELETE FROM stripe_user_locks').run())
  ro.exec('ROLLBACK');ro.close()
  // Fixture only: independent provider evidence says exact cs_expired expired,
  // no sub attached, worker stopped and staff reviewed. Unknown remains held.
  const provider={id:'cs_expired',status:'expired',subscription:null,attempt:'attempt_expired'}
  assert.equal(provider.id,by.expired.session_id);assert.equal(provider.attempt,by.expired.attempt_id);assert.equal(provider.status,'expired');assert.equal(provider.subscription,null)
  db.exec('BEGIN IMMEDIATE')
  const removeLock=db.prepare('DELETE FROM stripe_user_locks WHERE user_id=? AND lock_id=? AND operation=?')
  assert.equal(removeLock.run('expired','wrong-token','checkout').changes,0)
  assert.equal(removeLock.run('expired',by.expired.lock_id,by.expired.operation).changes,1)
  const removeAttempt=db.prepare('DELETE FROM stripe_checkout_attempts WHERE user_id=? AND attempt_id=? AND session_id=?')
  assert.equal(removeAttempt.run('expired',by.expired.attempt_id,by.expired.session_id).changes,1)
  db.exec('ROLLBACK')
  assert.equal(readPaymentHolds(db).length,3)
  db.exec('BEGIN IMMEDIATE')
  assert.equal(removeLock.run('expired',by.expired.lock_id,by.expired.operation).changes,1)
  assert.equal(removeAttempt.run('expired',by.expired.attempt_id,by.expired.session_id).changes,1)
  db.exec('COMMIT')
  // Terminal subscription fixture, fresh password-authorized deletion may retry;
  // CAS only unlocks the exact user's stuck deletion flag, never deletes user here.
  db.exec('BEGIN IMMEDIATE')
  assert.equal(db.prepare("UPDATE users SET checkout_delete_lock=0 WHERE id=? AND checkout_delete_lock=1 AND sub_id=? AND sub_status='canceled'").run('delete','sub_terminal').changes,1)
  db.exec('ROLLBACK')
  assert.equal(db.prepare("SELECT checkout_delete_lock FROM users WHERE id='delete'").get().checkout_delete_lock,1)
  db.exec('BEGIN IMMEDIATE')
  assert.equal(db.prepare("UPDATE users SET checkout_delete_lock=0 WHERE id=? AND checkout_delete_lock=1 AND sub_id=? AND sub_status='canceled'").run('delete','sub_terminal').changes,1)
  db.exec('COMMIT')
  assert.deepEqual(readPaymentHolds(db).map(r=>r.account_id),['unknown'])
  assert.equal(db.prepare('SELECT COUNT(*) n FROM users').get().n,3)
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0)
  console.log(JSON.stringify({synthetic:true,readonlyRows:3,unknownRetained:true,wrongCAS:0,rollbackRestored:true,exactExpiredCleared:true,deleteLockRollback:true,deleteLockCleared:true,users:3,actualStripeRequests:0}))
 }finally{db.close();rmSync(dir,{recursive:true,force:true,maxRetries:3})}
})
