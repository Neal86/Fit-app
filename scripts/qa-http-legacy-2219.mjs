import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHmac} from 'node:crypto'
import http from 'node:http'
for(const k of Object.keys(process.env))if(/^(STRIPE_|CRM_|REVENUECAT_|SMTP_|MAIL_CENTER_|AI_|OPENROUTER_|PRO_EMAILS|ADMIN_EMAILS|STUDIO_|FIT_STRIPE_SANDBOX)/.test(k))delete process.env[k]
const dir=mkdtempSync(join(tmpdir(),'fit-http-2219-')),port=4219,base='http://127.0.0.1:'+port,pw='fixture-pass-2049'
Object.assign(process.env,{DATA_DIR:dir,PORT:String(port),APP_URL:base,HOST:'127.0.0.1',CRM_EVENTS_URL:'https://crm.example.invalid/mail-center/events/fit', CRM_EVENT_SECRET:'fixture-00112233445566778899001122',CRM_MODE:'test',STRIPE_WEBHOOK_SECRET:'whsec_fixture'})
const original=globalThis.fetch
globalThis.fetch=async(url,opts)=>{if(new URL(url).origin===base)return original(url,opts);throw Error('external requests blocked')}
const {openDatabase}=await import('../server/db.mjs');const {crmFlush}=await import('../server/crm-events.mjs')
await import('../server/index.mjs')
let db;const rows=[]
const check=(name,ok,detail)=>{rows.push({name,ok:!!ok,detail});console.log(name,ok?'PASS':'FAIL',JSON.stringify(detail??null))}
async function call(path,method='GET',token,body,extra={}){
 const res=await original(base+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),...extra},body:body?(typeof body==='string'?body:JSON.stringify(body)):undefined})
 const t=await res.text();let data;try{data=JSON.parse(t)}catch{data=t}return{code:res.status,data}
}
async function signed(event){const raw=JSON.stringify(event),t=Math.floor(Date.now()/1000),sig=createHmac('sha256','whsec_fixture').update(t+'.'+raw).digest('hex');return call('/api/stripe/webhook','POST',null,raw,{'stripe-signature':'t='+t+',v1='+sig})}
const ev=(id,type,o)=>({id,type,created:Math.floor(Date.now()/1000),livemode:false,data:{object:o}})
try{
 for(let i=0;i<20;i++){try{if((await call('/healthz')).code===200)break}catch{}await new Promise(r=>setTimeout(r,100))}
 const reg=await call('/api/auth/register','POST',null,{email:'a@example.invalid',password:pw});assert.equal(reg.code,201);const a=reg.data.token
 const me=await call('/api/me','GET',a),id=me.data.id
 check('H01 immutable account ID in auth response',reg.data.id===id)
 const b=await call('/api/auth/login','POST',null,{email:'a@example.invalid',password:pw});assert.equal(b.code,200)
 check('H02 two sessions share immutable ID',b.data.id===id)
 db=openDatabase(join(dir,'fitflow.db'))
 db.prepare('UPDATE users SET stripe_customer_id=? WHERE id=?').run('cus_fixture',id)
 const sent=[]
 const flush=()=>crmFlush(db,{fetchImpl:async(_u,opt)=>{sent.push(JSON.parse(opt.body));return {status:200}}})
 await flush();sent.length=0
 const invoice={id:'in_fixture',customer:'cus_fixture',paid:true,amount_paid:1000,currency:'usd'}
 assert.equal((await signed(ev('evt_inv','invoice.paid',invoice))).code,200);await flush()
 assert.equal((await signed(ev('evt_inv_copy','invoice.payment_succeeded',invoice))).code,200);await flush()
 check('H03 invoice replay after delivered outbox does not resend',sent.filter(e=>e.type==='order').length===1,sent.filter(e=>e.type==='order').map(e=>e.cents))
 const refund={id:'ch_fixture',customer:'cus_fixture',currency:'usd'}
 for(const [n,amount] of [[1,300],[2,700],[3,100],[4,700]]){assert.equal((await signed(ev('evt_ref_'+n,'charge.refunded',{...refund,amount_refunded:amount}))).code,200);await flush()}
 check('H04 cumulative/out-of-order refund CRM sum equals ledger total',sent.filter(e=>e.type==='refund').reduce((s,e)=>s+e.cents,0)===700,sent.filter(e=>e.type==='refund').map(e=>e.cents))
 const payload={baseRev:0,records:[{coll:'water',id:'delayed',data:{id:'delayed',ml:321}}]}
 // Open request headers and first byte, pause while another device deletes.
 let end;const pending=new Promise((resolve,reject)=>{const text=JSON.stringify(payload);const req=http.request(base+'/api/sync',{method:'POST',headers:{Authorization:'Bearer '+a,'Content-Type':'application/json','Content-Length':Buffer.byteLength(text)}},res=>{res.resume();res.on('end',()=>resolve(res.statusCode))});req.on('error',reject);req.write(text.slice(0,1));end=()=>req.end(text.slice(1))})
 await new Promise(r=>setTimeout(r,200));const deletion=await call('/api/account','DELETE',b.data.token,{password:pw});assert.equal(deletion.code,200);end()
 const delayed=await pending;check('H05 already-entered offline request rejected after deletion',delayed===401,delayed)
 check('H06 offline retry with revoked session returns 401',(await call('/api/sync','POST',a,payload)).code===401)
 const re=await call('/api/auth/register','POST',null,{email:'a@example.invalid',password:pw});assert.equal(re.code,201)
 const newId=(await call('/api/me','GET',re.data.token)).data.id
 check('H07 same email re-register gets new ID',newId!==id)
 const replay=await call('/api/sync','POST',re.data.token,{...payload,accountId:id})
 check('H08 old account-bound queued write with new token refused',replay.code===409,replay.code)
 const p=await call('/api/sync','GET',re.data.token);check('H09 new account kept empty',p.data.records.length===0,p.data.records.length)
 const unbound=await call('/api/sync','POST',re.data.token,payload)
 check('L01 unbound old data with NEW token is refused',unbound.code===409&&unbound.data.code==='sync_upgrade_required',unbound)
 const after=await call('/api/sync','GET',re.data.token);check('L02 no imported old records under new account',after.data.records.length===0,after.data.records.length)
 const newPayload={accountId:newId,baseRev:after.data.rev,records:[{coll:'water',id:'new-owned',data:{id:'new-owned',ml:111}}]}
 const legitimate=await call('/api/sync','POST',re.data.token,newPayload);check('L03 new bound client writes',legitimate.code===200,legitimate.code)
 const replaySame=await call('/api/sync','POST',re.data.token,{records:newPayload.records});check('L04 old exact identical replay is accepted without mutation',replaySame.code===200&&replaySame.data.rev===legitimate.data.rev,replaySame.data)
 const mixed=await call('/api/sync','POST',re.data.token,{records:[...newPayload.records,{coll:'water',id:'unbound-new',data:{id:'unbound-new',ml:222}}]});check('L05 mixed unknown ownership rejects entire batch',mixed.code===409,mixed.code)
 const later=await call('/api/sync','GET',re.data.token);check('L06 READ remains available, no unbound-new record',later.code===200&&!later.data.records.some(x=>x.id==='unbound-new'),later.data.records.map(x=>x.id))
 await call('/api/account','DELETE',re.data.token,{password:pw})
 check('H10 integrity and foreign keys',db.prepare('PRAGMA integrity_check').get().integrity_check==='ok'&&db.prepare('PRAGMA foreign_key_check').all().length===0)
 console.log(JSON.stringify({at:new Date().toISOString(),passed:rows.filter(r=>r.ok).length,total:rows.length,actualStripeRequests:0,actualCRMRequests:0,rows}))
 process.exitCode=rows.every(r=>r.ok)?0:1
}catch(e){console.error(e);process.exitCode=1}
finally{db?.close();setTimeout(()=>{try{rmSync(dir,{recursive:true,force:true})}catch{}process.exit(process.exitCode||0)},100)}
