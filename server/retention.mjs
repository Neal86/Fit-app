// Data retention cleanup. Every behavior is OFF unless its env var is set.
import { anonymizeDeletedLedger } from './account-data.mjs'
import { backupSettings, cleanupBackups } from './backup.mjs'

function retentionDays(raw, name) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null
  const n = Number(raw)
  if (Number.isFinite(n) && n > 0) return n
  if (n !== 0) console.error(`[retention] invalid ${name}; disabled`)
  return null
}

export function retentionSettings(env = process.env) {
  const backup = backupSettings(env)
  const ledgerAnonymizeDays = retentionDays(env.RETENTION_LEDGER_ANONYMIZE_DAYS, 'RETENTION_LEDGER_ANONYMIZE_DAYS')
  return {
    backupKeep: backup.keep,
    backupMaxAgeDays: backup.maxAgeDays,
    ledgerAnonymizeDays,
    enabled: backup.maxAgeDays !== null || ledgerAnonymizeDays !== null,
  }
}

export function runRetention(db, dataDir, { env = process.env, now = Date.now() } = {}) {
  const settings = retentionSettings(env)
  const backups = cleanupBackups(dataDir, { keep: settings.backupKeep, maxAgeDays: settings.backupMaxAgeDays, now })
  const ledger = anonymizeDeletedLedger(db, settings.ledgerAnonymizeDays, now)
  console.log(`[retention] cleanup: backupsRemoved=${backups.removed} ledgerRowsAnonymized=${ledger.total}`)
  return { backups, ledger, settings }
}

export function startRetention(db, dataDir) {
  const run = () => {
    try {
      return runRetention(db, dataDir)
    } catch (err) {
      console.error('[retention] failed:', err?.message || err)
      return null
    }
  }
  run()
  const timer = setInterval(run, 86400_000)
  timer.unref()
  return run
}
