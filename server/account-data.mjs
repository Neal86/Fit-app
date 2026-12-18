// Delete live account data in a single transaction. Payment ledger rows retain
// provider references only; their account FK is cleared by ON DELETE SET NULL.
import { transaction } from './db.mjs'

/*
 * Payment ledger schema (server/operations.mjs):
 *   payment_receipts(invoice_id, user_id, customer_id, amount, currency, paid_at, deleted_at)
 *   payment_refunds(charge_id, user_id, customer_id, amount, currency, updated_at, deleted_at)
 *
 * Columns treated as personal identifiers:
 *   - user_id: account link. Cleared immediately when the account is deleted (FK SET NULL)
 *     and defensively cleared here for legacy rows whose user no longer exists.
 *   - customer_id: Stripe customer reference. Cleared after RETENTION_LEDGER_ANONYMIZE_DAYS.
 * There are no email, name or free-text columns in these tables.
 *
 * Columns retained for reconciliation: invoice_id / charge_id, amount, currency,
 * paid_at / updated_at (and the row's provider primary key). deleted_at only records
 * when the account was deleted so the retention age can be measured from deletion.
 */

export function deleteAccountData(db, userId) {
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
    // Remember when the account was deleted so ledger anonymization can age from this point.
    for (const table of ['payment_receipts', 'payment_refunds']) {
      if (hasTable(db, table) && hasColumn(db, table, 'deleted_at')) {
        db.prepare(`UPDATE ${table} SET deleted_at=? WHERE user_id=? AND deleted_at IS NULL`).run(Date.now(), userId)
      }
    }
    db.prepare('DELETE FROM users WHERE id=?').run(userId)
    return true
  })
}

function hasTable(db, name) {
  return !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name)
}

function hasColumn(db, table, column) {
  return db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column)
}

/** Remove personal identifiers from old ledger rows that belong to deleted accounts. */
export function anonymizeDeletedLedger(db, days, now = Date.now()) {
  if (!Number.isFinite(days) || days <= 0) return { receipts: 0, refunds: 0, total: 0 }
  const cutoff = now - days * 86400000
  let receipts = 0
  let refunds = 0
  if (hasTable(db, 'payment_receipts')) {
    const ageColumn = hasColumn(db, 'payment_receipts', 'deleted_at') ? 'COALESCE(deleted_at, paid_at)' : 'paid_at'
    receipts = db.prepare(`UPDATE payment_receipts
      SET user_id = NULL, customer_id = ''
      WHERE ${ageColumn} <= ?
        AND (user_id IS NULL OR NOT EXISTS (SELECT 1 FROM users u WHERE u.id = payment_receipts.user_id))
        AND (customer_id <> '' OR user_id IS NOT NULL)`).run(cutoff).changes
  }
  if (hasTable(db, 'payment_refunds')) {
    const ageColumn = hasColumn(db, 'payment_refunds', 'deleted_at') ? 'COALESCE(deleted_at, updated_at)' : 'updated_at'
    refunds = db.prepare(`UPDATE payment_refunds
      SET user_id = NULL, customer_id = ''
      WHERE ${ageColumn} <= ?
        AND (user_id IS NULL OR NOT EXISTS (SELECT 1 FROM users u WHERE u.id = payment_refunds.user_id))
        AND (customer_id <> '' OR user_id IS NOT NULL)`).run(cutoff).changes
  }
  return { receipts: Number(receipts || 0), refunds: Number(refunds || 0), total: Number(receipts || 0) + Number(refunds || 0) }
}
