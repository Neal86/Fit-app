import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { openDatabase } from './db.mjs'
import { operationsSchema } from './operations.mjs'
import { sourceRead,compareLedger } from '../scripts/crm-reconcile-readonly.mjs'
test('historical CRM grouped reconciliation: real SQLite snapshot, synthetic receiver data; no writes or provider calls',()=>{
  const dir=mkdtempSync(join(tmpdir(),'fit-crm-reconcile-')),file=join(dir,'fixture.sqlite'),db=openDatabase(file)
  try{
    operationsSchema(db)
    db.prepare('INSERT INTO users(id,email,pass_hash,salt,created_at) VALUES(?,?,?,?,?)').run('u','u@example.invalid','fixture','fixture',1)
    const receipt=db.prepare('INSERT INTO payment_receipts VALUES(?,?,?,?,?,?)')
    receipt.run('in_duplicate','u','cus_fixture',1000,'usd',2)
    receipt.run('in_missing','u','cus_fixture',800,'usd',2)
    receipt.run('in_equal','u','cus_fixture',500,'usd',2)
    db.prepare('INSERT INTO payment_refunds VALUES(?,?,?,?,?,?)').run('ch_cumulative','u','cus_fixture',700,'usd',3)
    db.prepare("DELETE FROM users WHERE id='u'").run()
    const ro=new DatabaseSync(file,{readOnly:true})
    try{
      ro.exec('PRAGMA query_only=ON; BEGIN')
      const s=sourceRead(ro)
      const agg=(type,payment,cents,events)=>({type,payment,cents,events,currency:'USD',mode:'test'})
      const crm={app:'fit',mode:'test',complete:true,rows:[agg('order','in_duplicate',2000,2),agg('refund','ch_cumulative',1800,4),agg('order','in_equal',500,1),agg('order','in_receiver_only',600,1)]}
      const result=compareLedger(s,crm,'test')
      assert.equal(result.sourceDetached,4)
      assert.equal(result.differences.length,4)
      assert.equal(result.differences.find(r=>r.reason==='MULTIPLE_ORDER_EVENTS').deltaCents,1000)
      assert.equal(result.differences.find(r=>r.reason==='AMOUNT_MISMATCH_REVIEW').deltaCents,1100)
      assert.equal(result.differences.find(r=>r.reason==='SOURCE_ONLY_OR_PENDING_DELIVERY').receiverCents,null)
      assert.equal(result.differences.find(r=>r.reason==='RECEIVER_ONLY_OR_PRE_COVERAGE').sourceCents,null)
      assert.throws(()=>compareLedger(s,{...crm,complete:false},'test'))
      assert.throws(()=>compareLedger(s,crm,'live'))
      assert.throws(()=>compareLedger(s,{...crm,rows:[...crm.rows,crm.rows[0]]},'test'))
      assert.throws(()=>ro.prepare('DELETE FROM payment_receipts').run())
      const raw=JSON.stringify(result);assert.ok(!raw.includes('in_duplicate')&&!raw.includes('cus_fixture'))
      console.log(JSON.stringify({synthetic:true,actualStripeRequests:0,actualCRMRequests:0,...result}))
      ro.exec('ROLLBACK')
    }finally{ro.close()}
    assert.equal(db.prepare('SELECT count(*) n FROM payment_receipts').get().n,3)
    assert.equal(db.prepare('SELECT count(*) n FROM payment_refunds').get().n,1)
  }finally{db.close();rmSync(dir,{recursive:true,force:true,maxRetries:3})}
})
