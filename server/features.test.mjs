import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { openDatabase } from './db.mjs'
import { socialSchema, socialProfile, updateSocial, recordReferral, leaderboard } from './social.mjs'
import { nativeEntitlement, refreshNative, verifiedEntitlement, verifyNativeWebhook } from './native-billing.mjs'
import { entitlement } from './billing.mjs'
const make = () => { const db=openDatabase(':memory:'); socialSchema(db); for(const id of ['a','b','c']) db.prepare('INSERT INTO users (id,email,pass_hash,salt,created_at) VALUES (?,?,?,?,?)').run(id,`${id}@test.com`,'hash','salt',0);return db }
test('leaderboard is opt-in, counts unique UTC days, ignores future/deleted/invalid logs and withdraws immediately',()=>{
 const db=make(); const now=Date.parse('2026-12-10T12:00:00Z')
 const put=(id,date,deleted=0)=>db.prepare('INSERT INTO records VALUES (?,?,?,?,?,?)').run('a','logs',id,JSON.stringify({completedAt:date,duration:20,completedExerciseIds:['squat']}),1,deleted)
 put('1','2026-12-09T00:00:00Z');put('2','2026-12-09T08:00:00Z');put('3','2026-12-10T10:00:00Z');put('future','2026-12-11T10:00:00Z');put('deleted','2026-12-08T10:00:00Z',1);put('old','2026-12-01T10:00:00Z');put('bad','bad')
 assert.equal(leaderboard(db,'a',now).entries.length,0)
 updateSocial(db,'a',{nickname:'Athlete',optedIn:true})
 const board=leaderboard(db,'a',now)
 assert.equal(board.week,'2026-12-07'); assert.equal(board.entries[0].days,2);assert.equal(board.entries[0].self,true)
 assert.equal(JSON.stringify(board).includes('@test.com'),false)
 assert.throws(()=>updateSocial(db,'a',{nickname:'a@test.com',optedIn:true}))
 updateSocial(db,'a',{nickname:'',optedIn:false});assert.equal(leaderboard(db,'a',now).entries.length,0)
 db.close()
})
test('referrals cannot self refer or be reassigned, and account deletion cleans related data',()=>{
 const db=make();const a=socialProfile(db,'a'),b=socialProfile(db,'b')
 recordReferral(db,'a',a.inviteCode);assert.equal(socialProfile(db,'a').invited,0)
 recordReferral(db,'c',a.inviteCode);recordReferral(db,'c',b.inviteCode)
 assert.equal(socialProfile(db,'a').invited,1);assert.equal(socialProfile(db,'b').invited,0)
 db.prepare('DELETE FROM users WHERE id=?').run('c');assert.equal(socialProfile(db,'a').invited,0);db.close()
})
test('native verification rejects sandbox in production, malformed expiry, and forged webhook authorization',()=>{
 const old={...process.env};try{
 delete process.env.REVENUECAT_ALLOW_SANDBOX;process.env.REVENUECAT_ENTITLEMENT='pro';process.env.REVENUECAT_WEBHOOK_SECRET='test-secret'
 const sub={entitlements:{pro:{product_identifier:'monthly',expires_date:'2030-01-01T00:00:00Z'}},subscriptions:{monthly:{is_sandbox:true,store:'app_store'}}}
 assert.equal(verifiedEntitlement(sub).expires,0)
 process.env.REVENUECAT_ALLOW_SANDBOX='1';assert.ok(verifiedEntitlement(sub).expires>Date.now())
 sub.entitlements.pro.expires_date='garbage';assert.equal(verifiedEntitlement(sub).expires,0)
 assert.throws(()=>verifyNativeWebhook('Bearer wrong'));assert.doesNotThrow(()=>verifyNativeWebhook('Bearer test-secret'))
 }finally{for(const k of ['REVENUECAT_ALLOW_SANDBOX','REVENUECAT_ENTITLEMENT','REVENUECAT_WEBHOOK_SECRET']){if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k]}}
})
test('server obtains native entitlement from provider, revokes it, keeps Stripe independent and fails closed on stale cache',async()=>{
 const db=make();let active=true;let requested=''
 const server=http.createServer((req,res)=>{requested=req.url;assert.equal(req.headers.authorization,'Bearer test-server-key');res.setHeader('content-type','application/json');res.end(JSON.stringify({subscriber:{entitlements:active?{pro:{product_identifier:'monthly',expires_date:new Date(Date.now()+3600000).toISOString()}}:{},subscriptions:{monthly:{store:'app_store',is_sandbox:false}}}}))}).listen(0)
 await new Promise(resolve=>server.once('listening',resolve));const old={...process.env}
 process.env.REVENUECAT_API_BASE=`http://127.0.0.1:${server.address().port}`;process.env.REVENUECAT_SECRET_KEY='test-server-key';process.env.REVENUECAT_ENTITLEMENT='pro'
 try{
 await refreshNative(db,'a',true);assert.equal(requested,'/subscribers/a');assert.equal(entitlement(db,{id:'a'}).pro,true)
 active=false;await refreshNative(db,'a',true);assert.equal(entitlement(db,{id:'a'}).pro,false)
 db.prepare('UPDATE users SET pro_until=? WHERE id=?').run(Date.now()+3600000,'a');assert.equal(entitlement(db,{id:'a'}).pro,true)
 db.prepare('UPDATE native_entitlements SET expires_at=?,checked_at=? WHERE user_id=?').run(Date.now()+3600000,Date.now()-86400001,'a');assert.equal(nativeEntitlement(db,'a'),undefined)
 }finally{server.close();db.close();for(const k of ['REVENUECAT_API_BASE','REVENUECAT_SECRET_KEY','REVENUECAT_ENTITLEMENT']){if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k]}}
})
