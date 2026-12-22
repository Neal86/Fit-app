// Local operator inventory only. No provider calls, no mutation, no secret or
// request_json output. Run on a controlled consistent backup/authorized RO DB.
import { DatabaseSync } from 'node:sqlite'
import { pathToFileURL } from 'node:url'
export function readPaymentHolds(db,limit=100) {
  if(!Number.isSafeInteger(limit)||limit<1||limit>1000)throw Error('Invalid limit')
  return db.prepare(`SELECT u.id AS account_id, u.checkout_delete_lock AS delete_lock,
   u.stripe_customer_id AS customer_id,u.sub_id AS subscription_id,u.sub_status AS subscription_status,
   a.attempt_id,a.created_at AS attempt_created_at,a.session_id,l.lock_id,l.operation,l.acquired_at AS lock_at
   FROM users u LEFT JOIN stripe_checkout_attempts a ON a.user_id=u.id
   LEFT JOIN stripe_user_locks l ON l.user_id=u.id
   WHERE u.checkout_delete_lock=1 OR a.user_id IS NOT NULL OR l.user_id IS NOT NULL
   ORDER BY COALESCE(l.acquired_at,a.created_at,u.created_at),u.id LIMIT ?`).all(limit)
}
export function classifyHold(row) {
  if(row.lock_id)return 'STOP_WORKERS_VERIFY_PROVIDER_BEFORE_RELEASING_ORPHAN'
  if(row.attempt_id&&!row.session_id)return 'UNKNOWN_CHECKOUT_DO_NOT_CLEAR'
  if(row.session_id)return 'VERIFY_EXACT_SESSION_AND_LINKED_SUBSCRIPTION'
  if(row.delete_lock)return 'VERIFY_TERMINAL_SUBSCRIPTION_AND_ACCOUNT_EXISTS'
  return 'NO_HOLD'
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 const file=process.argv[2]
 if(!file||process.argv.length!==3){console.error('Usage: node scripts/payment-reconcile-readonly.mjs <authorized-consistent-db-file>');process.exit(2)}
 const db=new DatabaseSync(file,{readOnly:true})
 try{
  db.exec('PRAGMA query_only=ON; BEGIN')
  const rows=readPaymentHolds(db,100).map(row=>({...row,disposition:classifyHold(row)}))
  console.log(JSON.stringify({at:new Date().toISOString(),scope:'local read-only; never release from this tool',limit:100,morePossible:rows.length===100,rows},null,2))
  db.exec('ROLLBACK')
 }finally{db.close()}
}
