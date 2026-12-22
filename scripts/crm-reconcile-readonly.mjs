// Only compare an authorized, consistent FIT SQLite snapshot and complete
// grouped CRM export. No network, no writes to either ledger; never replay.
import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const key = (r) => [r.type,r.currency.toUpperCase(),r.payment].join('|')
const redacted = (k) => createHash('sha256').update(k).digest('hex').slice(0,16)
const validate = (r) => {
  if(!['order','refund'].includes(r.type)||typeof r.currency!=='string'||!/^[a-z]{3}$/i.test(r.currency)||typeof r.payment!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(r.payment)||!Number.isSafeInteger(r.cents)||r.cents<0)throw Error('Invalid ledger aggregate')
}
export function sourceRead(db) {
  const coverage = Number(db.prepare("SELECT value FROM ops_meta WHERE key='receipts_since'").get()?.value)
  if(!Number.isSafeInteger(coverage)||coverage<=0)throw Error('Missing collection start')
  const receipts=db.prepare("SELECT 'order' AS type,invoice_id AS payment, currency,amount AS cents,user_id IS NULL AS detached FROM payment_receipts WHERE amount>0").all()
  const refunds=db.prepare("SELECT 'refund' AS type,charge_id AS payment, currency,amount AS cents,user_id IS NULL AS detached FROM payment_refunds WHERE amount>0").all()
  return {coverage,rows:[...receipts,...refunds]}
}
export function compareLedger(source,receiver,mode) {
  if(!['test','live'].includes(mode)||receiver.app!=='fit'||receiver.mode!==mode||receiver.complete!==true||!Array.isArray(receiver.rows))throw Error('Require complete FIT-only receiver aggregate with verified test/live provenance')
  const src=new Map(),dst=new Map()
  for(const r of source.rows){validate(r);const k=key(r);if(src.has(k))throw Error('Duplicate source payment key');src.set(k,r)}
  for(const r of receiver.rows){validate(r);if(r.mode!==mode||!Number.isSafeInteger(r.events)||r.events<1)throw Error('Invalid CRM aggregate event count or mode');const k=key(r);if(dst.has(k))throw Error('Group receiver by type/currency/payment first');dst.set(k,r)}
  const differences=[]
  for(const k of new Set([...src.keys(),...dst.keys()])){
    const a=src.get(k),b=dst.get(k),same=!!a&&!!b&&a.cents===b.cents
    const duplicate=(b?.type==='order'&&b.events>1)
    if(!same||duplicate)differences.push({paymentHash:redacted(k),type:(a??b).type,currency:(a??b).currency.toUpperCase(),sourceCents:a?.cents??null,receiverCents:b?.cents??null,receiverEvents:b?.events??null,deltaCents:a&&b?b.cents-a.cents:null,reason:!a?'RECEIVER_ONLY_OR_PRE_COVERAGE':!b?'SOURCE_ONLY_OR_PENDING_DELIVERY':duplicate?'MULTIPLE_ORDER_EVENTS':'AMOUNT_MISMATCH_REVIEW',detachedSource:a?!!a.detached:null})
  }
  return {mode,collectionStart:source.coverage,sourcePayments:src.size,receiverPayments:dst.size,sourceDetached:source.rows.filter(r=>r.detached).length,differences,notice:'Review only: coverage gaps, pending/dropped outbox, historical cumulative refunds and receiver retention can explain differences. No automatic correction. No zero imputation for unmatched rows.'}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.argv.length!==5)throw Error('Usage: node scripts/crm-reconcile-readonly.mjs <authorized-snapshot.sqlite> <complete-receiver-aggregate.json> <test|live>')
  const db=new DatabaseSync(process.argv[2],{readOnly:true})
  try{db.exec('PRAGMA query_only=ON; BEGIN');const source=sourceRead(db),receiver=JSON.parse(readFileSync(process.argv[3],'utf8'));console.log(JSON.stringify(compareLedger(source,receiver,process.argv[4]),null,2));db.exec('ROLLBACK')}finally{db.close()}
}
