// Delete live account data in a single transaction. Payment ledger rows retain
// provider references only; their account FK is cleared by ON DELETE SET NULL.
import { transaction } from './db.mjs'
import { crmEmit, crmCustomer } from './crm-events.mjs'
export function deleteAccountData(db, userId, notifyEnv) {
  return transaction(db, () => {
    const user = db.prepare('SELECT email FROM users WHERE id=?').get(userId)
    if (!user) return false
    // Invitations are keyed by email, not by the invited user's FK.
    db.prepare('DELETE FROM family_members WHERE email=?').run(user.email)
    // Preserve administrative event types/timestamps but unlink deleted identities.
    if (db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='admin_audit'").get()) {
      db.prepare("UPDATE admin_audit SET actor_id=NULL, detail='' WHERE actor_id=?").run(userId)
      db.prepare("UPDATE admin_audit SET target_id=NULL, detail='' WHERE target_id=?").run(userId)
    }
    if(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='crm_outbox'").get()){
      db.prepare("DELETE FROM crm_outbox WHERE json_valid(body) AND json_extract(body,'$.customer')=? AND json_extract(body,'$.type') NOT IN ('order','refund','withdraw')").run(crmCustomer(userId))
    }
    db.prepare('DELETE FROM users WHERE id=?').run(userId)
    if(notifyEnv)crmEmit(db,'withdraw',userId,{key:'withdraw'},notifyEnv)
    return true
  })
}


// Preserve the main-branch CRM withdrawal after a successful live deletion.
// A disabled/unavailable CRM does not block the customer's deletion request.
// Delivery/reconciliation at the CRM receiver is a separate operational gate.
export function deleteAccountAndNotify(db, userId, env = process.env) {
  return deleteAccountData(db,userId,env)
}
