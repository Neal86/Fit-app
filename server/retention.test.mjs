import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, rmSync, utimesSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openDatabase } from './db.mjs'
import { operationsSchema } from './operations.mjs'
import { deleteAccountData } from './account-data.mjs'
import { backupSettings } from './backup.mjs'
import { retentionSettings, runRetention } from './retention.mjs'

const DAY = 86400000

function tempDir() {
  return mkdtempSync(join(dirname(fileURLToPath(import.meta.url)), '.retention-test-'))
}

function addBackup(dir, name, ageDays, now = Date.now()) {
  const backupsDir = join(dir, 'backups')
  mkdirSync(backupsDir, { recursive: true })
  const path = join(backupsDir, name)
  writeFileSync(path, 'synthetic')
  const t = (now - ageDays * DAY) / 1000
  utimesSync(path, t, t)
}

function backupNames(dir) {
  return readdirSync(join(dir, 'backups')).sort()
}

test('retention defaults are off and delete nothing', () => {
  const dir = tempDir()
  const db = openDatabase(':memory:')
  try {
    operationsSchema(db)
    assert.deepEqual(retentionSettings({}), { backupKeep: 14, backupMaxAgeDays: null, ledgerAnonymizeDays: null, enabled: false })
    addBackup(dir, 'fitflow-2020-01-01.db', 400)
    addBackup(dir, 'fitflow-2020-01-02.db', 400)
    db.prepare('INSERT INTO users (id,email,pass_hash,salt,created_at) VALUES (?,?,?,?,?)').run('u', 'gone@example.invalid', 'hash', 'salt', 0)
    db.prepare('INSERT INTO payment_receipts(invoice_id,user_id,customer_id,amount,currency,paid_at) VALUES (?,?,?,?,?,?)')
      .run('in_old', 'u', 'cus_gone', 999, 'usd', Date.now() - 400 * DAY)
    assert.equal(deleteAccountData(db, 'u'), true)
    const result = runRetention(db, dir, { env: {} })
    assert.equal(result.backups.removed, 0)
    assert.equal(result.ledger.total, 0)
    assert.deepEqual(backupNames(dir), ['fitflow-2020-01-01.db', 'fitflow-2020-01-02.db'])
    const row = db.prepare("SELECT * FROM payment_receipts WHERE invoice_id='in_old'").get()
    assert.equal(row.user_id, null)
    assert.equal(row.customer_id, 'cus_gone')
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('BACKUP_MAX_AGE_DAYS removes old snapshots and enables through env', () => {
  const dir = tempDir()
  const db = openDatabase(':memory:')
  try {
    const env = { BACKUP_KEEP: '10', BACKUP_MAX_AGE_DAYS: '30' }
    assert.equal(backupSettings(env).maxAgeDays, 30)
    assert.equal(retentionSettings(env).backupMaxAgeDays, 30)
    addBackup(dir, 'fitflow-2020-01-01.db', 100)
    addBackup(dir, 'fitflow-2020-01-02.db', 100)
    addBackup(dir, 'fitflow-2026-12-10.db', 1)
    const result = runRetention(db, dir, { env })
    assert.equal(result.backups.removed, 2)
    assert.deepEqual(backupNames(dir), ['fitflow-2026-12-10.db'])
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('newest backup is never deleted even when older than the max age', () => {
  const dir = tempDir()
  const db = openDatabase(':memory:')
  try {
    addBackup(dir, 'fitflow-2020-01-01.db', 400)
    addBackup(dir, 'fitflow-2020-01-02.db', 400)
    addBackup(dir, 'fitflow-2020-01-03.db', 400)
    const result = runRetention(db, dir, { env: { BACKUP_MAX_AGE_DAYS: '1' } })
    assert.equal(result.backups.removed, 2)
    assert.deepEqual(backupNames(dir), ['fitflow-2020-01-03.db'])
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('RETENTION_LEDGER_ANONYMIZE_DAYS clears personal ids on old deleted-account ledger rows and keeps reconciliation fields', () => {
  const dir = tempDir()
  const db = openDatabase(':memory:')
  try {
    operationsSchema(db)
    const now = Date.now()
    const old = now - 60 * DAY
    const recent = now - 5 * DAY
    for (const id of ['gone', 'gone2', 'live']) {
      db.prepare('INSERT INTO users (id,email,pass_hash,salt,created_at) VALUES (?,?,?,?,?)').run(id, `${id}@example.invalid`, 'hash', 'salt', 0)
    }
    db.prepare('INSERT INTO payment_receipts(invoice_id,user_id,customer_id,amount,currency,paid_at) VALUES (?,?,?,?,?,?)')
      .run('in_gone', 'gone', 'cus_gone', 999, 'usd', old)
    db.prepare('INSERT INTO payment_refunds(charge_id,user_id,customer_id,amount,currency,updated_at) VALUES (?,?,?,?,?,?)')
      .run('ch_gone', 'gone', 'cus_gone', 200, 'usd', old)
    db.prepare('INSERT INTO payment_receipts(invoice_id,user_id,customer_id,amount,currency,paid_at) VALUES (?,?,?,?,?,?)')
      .run('in_gone2', 'gone2', 'cus_gone2', 500, 'eur', recent)
    db.prepare('INSERT INTO payment_receipts(invoice_id,user_id,customer_id,amount,currency,paid_at) VALUES (?,?,?,?,?,?)')
      .run('in_live', 'live', 'cus_live', 1500, 'usd', old)
    assert.equal(deleteAccountData(db, 'gone'), true)
    assert.equal(deleteAccountData(db, 'gone2'), true)
    // Simulate accounts deleted 60 and 5 days ago respectively.
    db.prepare("UPDATE payment_receipts SET deleted_at=? WHERE invoice_id='in_gone'").run(old)
    db.prepare("UPDATE payment_refunds SET deleted_at=? WHERE charge_id='ch_gone'").run(old)
    db.prepare("UPDATE payment_receipts SET deleted_at=? WHERE invoice_id='in_gone2'").run(recent)

    const off = runRetention(db, dir, { env: {}, now })
    assert.equal(off.ledger.total, 0)
    assert.equal(db.prepare("SELECT customer_id FROM payment_receipts WHERE invoice_id='in_gone'").get().customer_id, 'cus_gone')

    const on = runRetention(db, dir, { env: { RETENTION_LEDGER_ANONYMIZE_DAYS: '30' }, now })
    assert.equal(on.ledger.total, 2)

    const receipt = db.prepare("SELECT * FROM payment_receipts WHERE invoice_id='in_gone'").get()
    assert.equal(receipt.user_id, null)
    assert.equal(receipt.customer_id, '')
    assert.deepEqual([receipt.invoice_id, receipt.amount, receipt.currency, receipt.paid_at], ['in_gone', 999, 'usd', old])

    const refund = db.prepare("SELECT * FROM payment_refunds WHERE charge_id='ch_gone'").get()
    assert.equal(refund.user_id, null)
    assert.equal(refund.customer_id, '')
    assert.deepEqual([refund.charge_id, refund.amount, refund.currency, refund.updated_at], ['ch_gone', 200, 'usd', old])

    const recentDeleted = db.prepare("SELECT user_id, customer_id FROM payment_receipts WHERE invoice_id='in_gone2'").get()
    assert.deepEqual({ ...recentDeleted }, { user_id: null, customer_id: 'cus_gone2' })

    const liveRow = db.prepare("SELECT user_id, customer_id FROM payment_receipts WHERE invoice_id='in_live'").get()
    assert.deepEqual({ ...liveRow }, { user_id: 'live', customer_id: 'cus_live' })
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
