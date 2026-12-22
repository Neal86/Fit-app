import { timingSafeEqual } from 'node:crypto'
export function operationsSchema(db) {
 db.exec(`CREATE TABLE IF NOT EXISTS payment_receipts (
 invoice_id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
 customer_id TEXT NOT NULL, amount INTEGER NOT NULL, currency TEXT NOT NULL, paid_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS payment_refunds (
 charge_id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
 customer_id TEXT NOT NULL, amount INTEGER NOT NULL, currency TEXT NOT NULL, updated_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS signup_attribution (
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, source TEXT NOT NULL, medium TEXT NOT NULL, campaign TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS admin_audit (id INTEGER PRIMARY KEY, actor_id TEXT, action TEXT NOT NULL, target_id TEXT, detail TEXT, ts INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS ops_meta (key TEXT PRIMARY KEY,value TEXT NOT NULL);`)
 db.prepare("INSERT OR IGNORE INTO ops_meta VALUES ('receipts_since',?)").run(String(Date.now()))
}
export function recordCampaign(db,userId,data) {
 const clean=v=>typeof v==='string' && /^[a-zA-Z0-9_.-]{1,80}$/.test(v)?v:''
 const source=clean(data?.source),medium=clean(data?.medium),campaign=clean(data?.campaign)
 if(source||medium||campaign)db.prepare('INSERT OR IGNORE INTO signup_attribution VALUES (?,?,?,?)').run(userId,source,medium,campaign)
}
export function recordMoney(db,event) {
 const o=event.data?.object
 if(!o||!['invoice.paid','invoice.payment_succeeded','charge.refunded'].includes(event.type))return
 const customer=typeof o.customer==='string'?o.customer:o.customer?.id
 const user=db.prepare('SELECT id FROM users WHERE stripe_customer_id=?').get(customer??'')
 if(!user)return // Shared Stripe account: do not import other applications' payments.
 const currency=String(o.currency??'').toLowerCase()
 if(!/^[a-z]{3}$/.test(currency)||typeof o.id!=='string')return
 if(event.type==='charge.refunded'){
  if(!Number.isSafeInteger(o.amount_refunded)||o.amount_refunded<0)return
  const previous=db.prepare('SELECT amount,customer_id,currency FROM payment_refunds WHERE charge_id=?').get(o.id)
  if(previous && (previous.customer_id!==customer || previous.currency!==currency))return
  const delta=o.amount_refunded-(previous?.amount??0)
  if(delta<=0)return
  db.prepare(`INSERT INTO payment_refunds VALUES (?,?,?,?,?,?) ON CONFLICT(charge_id) DO UPDATE SET
   amount=excluded.amount,updated_at=MAX(payment_refunds.updated_at,excluded.updated_at)`)
   .run(o.id,user.id,customer,o.amount_refunded,currency,Math.min(Date.now(),Number(event.created||0)*1000||Date.now()))
  return {type:'refund',userId:user.id,key:'ref/'+o.id+'/'+o.amount_refunded,currency,cents:delta,payment:o.id}
 }else{
  if(!Number.isSafeInteger(o.amount_paid)||o.amount_paid<0||o.paid===false)return
  const added=db.prepare('INSERT OR IGNORE INTO payment_receipts VALUES (?,?,?,?,?,?)').run(o.id,user.id,customer,o.amount_paid,currency,Number(o.status_transitions?.paid_at??event.created??Date.now()/1000)*1000)
  if(added.changes && o.amount_paid>0)return {type:'order',userId:user.id,key:'inv/'+o.id,currency,cents:o.amount_paid,payment:o.id}
 }
}
export function moneyReport(db) {
 const since=Date.now()-30*86400000
 const paid=db.prepare('SELECT currency,SUM(amount) AS gross,COUNT(*) AS invoices FROM payment_receipts WHERE paid_at>=? GROUP BY currency').all(since)
 const refunds=db.prepare('SELECT currency,SUM(amount) AS refunds FROM payment_refunds WHERE updated_at>=? GROUP BY currency').all(since)
 return {since:Number(db.prepare("SELECT value FROM ops_meta WHERE key='receipts_since'").get()?.value),
  currencies:[...new Set([...paid,...refunds].map(x=>x.currency))].map(currency=>({currency,gross:paid.find(x=>x.currency===currency)?.gross??0,refunds:refunds.find(x=>x.currency===currency)?.refunds??0,invoices:paid.find(x=>x.currency===currency)?.invoices??0})),
  note:'Signed Stripe webhooks only, since collection began. Refunds are cumulative per charge updated in this period, not a cash-flow or tax report.'}
}
export function growthReport(db) {
 return {referrals:db.prepare('SELECT COUNT(*) AS n FROM referrals').get().n,
  referredPayers:db.prepare('SELECT COUNT(DISTINCT r.invitee_id) AS n FROM referrals r JOIN payment_receipts p ON p.user_id=r.invitee_id WHERE p.amount>0').get().n,
  campaigns:db.prepare(`SELECT a.source,a.medium,a.campaign,COUNT(*) AS signups,
   SUM(CASE WHEN EXISTS(SELECT 1 FROM payment_receipts p WHERE p.user_id=a.user_id AND p.amount>0) THEN 1 ELSE 0 END) AS payers
   FROM signup_attribution a GROUP BY a.source,a.medium,a.campaign ORDER BY signups DESC LIMIT 100`).all()}
}
export function usersPage(db,q='',offset=0) {
 const term=String(q).slice(0,100),page=Math.max(0,Math.min(100000,Number(offset)||0))
 return {items:db.prepare(`SELECT id,email,verified,email_confirmed_at,created_at,last_seen,sub_plan,sub_status,pro_until,suspended
 FROM users WHERE instr(lower(email),lower(?))>0 ORDER BY created_at DESC LIMIT 25 OFFSET ?`).all(term,page),
 total:db.prepare('SELECT COUNT(*) AS n FROM users WHERE instr(lower(email),lower(?))>0').get(term).n,offset:page}
}
export function audit(db,actor,action,target='',detail='') {db.prepare('INSERT INTO admin_audit (actor_id,action,target_id,detail,ts) VALUES (?,?,?,?,?)').run(actor,action,target,String(detail).slice(0,200),Date.now())}
export function changeAccess(db,actor,target,suspended,protectedEmails) {
 if(typeof suspended!=='boolean')throw Object.assign(new Error('Invalid suspension state.'),{status:400})
 const user=db.prepare('SELECT email FROM users WHERE id=?').get(target)
 if(!user)throw Object.assign(new Error('User not found.'),{status:404})
 if(actor===target||protectedEmails.has(user.email))throw Object.assign(new Error('Administrator accounts cannot be suspended here.'),{status:403})
 db.prepare('UPDATE users SET suspended=? WHERE id=?').run(Number(suspended),target)
 if(suspended)db.prepare('DELETE FROM sessions WHERE user_id=?').run(target)
 audit(db,actor,suspended?'suspend':'restore',target)
}
export function validServiceToken(header,secret) {
 if(typeof secret!=='string'||secret.length<32)return false
 const a=Buffer.from(String(header??'')),b=Buffer.from(`Bearer ${secret}`)
 return a.length===b.length&&timingSafeEqual(a,b)
}
