// Daily consistent SQLite snapshots (VACUUM INTO), retaining at most 14 UTC dates.
// A lower BACKUP_KEEP count is allowed; never lengthen beyond the stated maximum.
import { mkdirSync, readdirSync, statSync, unlinkSync, existsSync } from 'node:fs'
import { join } from 'node:path'

export function startBackups(db, dataDir) {
  const dir = join(dataDir, 'backups')
  mkdirSync(dir, { recursive: true })

  const run = () => {
    const name = `fitflow-${new Date().toISOString().slice(0, 10)}.db`
    const path = join(dir, name)
    try {
      if (!existsSync(path)) {
        db.exec(`VACUUM INTO '${path.replace(/'/g, "''")}'`)
        console.log(`[backup] wrote ${name}`)
      }
      pruneBackups(dataDir)
    } catch (err) {
      console.error('[backup] failed:', err?.message || err)
    }
  }
  run()
  // Check hourly; a new file is written once per UTC day.
  const timer = setInterval(run, 3600_000)
  timer.unref()
  return run
}

export function pruneBackups(dataDir, now = new Date(), configured = process.env.BACKUP_KEEP) {
  const requested = Number(configured || 14)
  const keep = Number.isInteger(requested) && requested > 0 ? Math.min(requested,14) : 14
  const cutoff = new Date(now.getTime())
  cutoff.setUTCDate(cutoff.getUTCDate() - 13)
  const day = cutoff.toISOString().slice(0,10)
  const files = listBackups(dataDir)
  const expire = files.filter((f,i) => i >= keep || f.name.slice(8,18) < day)
  for (const f of expire) unlinkSync(join(dataDir,'backups',f.name))
  return expire.map(f => f.name)
}

export function listBackups(dataDir) {
  const dir = join(dataDir, 'backups')
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => /^fitflow-\d{4}-\d{2}-\d{2}\.db$/.test(f))
    .map((name) => ({ name, size: statSync(join(dir, name)).size }))
    .sort((a, b) => b.name.localeCompare(a.name))
}
