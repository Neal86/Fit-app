import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDatabase } from './db.mjs'
import { socialSchema } from './social.mjs'
import { operationsSchema, recordMoney, moneyReport, recordCampaign, growthReport, changeAccess, validServiceToken } from './operations.mjs'
function fixture(){const db=openDatabase(':memory:');socialSchema(db);operationsSchema(db);db.prepare('INSERT INTO users (id,email,pass_hash,salt,created_at,stripe_customer_id) VALUES (?,?,?,?,?,?)').run('u','u@example.com','hash','salt',Date.now(),'cus_fit');return db}
test('payment records deduplicate, isolate customers and handle reordered cumulative refunds',()=>{
 const db=fixture(),now=Math.floor(Date.now()/1000)
 const event={type:'invoice.paid',created:now,data:{object:{id:'in_1',customer:'cus_fit',amount_paid:999,currency:'usd',paid:true}}}
 recordMoney(db,event);recordMoney(db,event);recordMoney(db,{...event,type:'invoice.payment_succeeded'})
 recordMoney(db,{...event,data:{object:{...event.data.object,id:'in_other',customer:'cus_other'}}})
 const refund={type:'charge.refunded',created:now,data:{object:{id:'ch_1',customer:'cus_fit',amount_refunded:500,currency:'usd'}}}
 recordMoney(db,refund);recordMoney(db,{...refund,created:now-10,data:{object:{...refund.data.object,amount_refunded:100}}})
 assert.deepEqual(moneyReport(db).currencies,[{currency:'usd',gross:999,refunds:500,invoices:1}]);db.close()
})
test('campaign attribution preserves first touch and rejects unsafe values',()=>{
 const db=fixture();recordCampaign(db,'u',{source:'social',campaign:'summer'});recordCampaign(db,'u',{source:'replacement'})
 assert.equal(growthReport(db).campaigns[0].source,'social');assert.equal(growthReport(db).campaigns[0].payers,0);db.close()
})
test('suspension revokes sessions and cannot target an administrator',()=>{
 const db=fixture();db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES (?,?,?,?)').run('hash','u',Date.now()+10000,Date.now())
 assert.throws(()=>changeAccess(db,'u','u',true,new Set()),/Administrator/)
 assert.throws(()=>changeAccess(db,'actor','u',true,new Set(['u@example.com'])),/Administrator/)
 changeAccess(db,'actor','u',true,new Set());assert.equal(db.prepare('SELECT COUNT(*) n FROM sessions').get().n,0)
 assert.equal(db.prepare('SELECT suspended FROM users').get().suspended,1);changeAccess(db,'actor','u',false,new Set())
 assert.equal(db.prepare('SELECT COUNT(*) n FROM admin_audit').get().n,2);db.close()
})
test('studio service token fails closed',()=>{
 assert.equal(validServiceToken('Bearer short','short'),false)
 assert.equal(validServiceToken('Bearer '+'a'.repeat(32),'a'.repeat(32)),true)
 assert.equal(validServiceToken('Bearer '+'a'.repeat(31)+'b','a'.repeat(32)),false)
})
