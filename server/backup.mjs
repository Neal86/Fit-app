// Daily consistent SQLite snapshots (VACUUM INTO), keeping the most recent BACKUP_KEEP files.
// Optional BACKUP_MAX_AGE_DAYS also removes snapshots older than N days, but never the newest one.
import { mkdirSync, readdirSync, statSync, unlinkSync, existsSync } from 'node:fs'
import { join } from 'node:path'

export function backupSettings(env = process.env) {
  const keepRaw = Number(env.BACKUP_KEEP ?? 14)
  const keep = Number.isFinite(keepRaw) && keepRaw >= 1 ? Math.floor(keepRaw) : 14
  const maxAgeRaw = env.BACKUP_MAX_AGE_DAYS
  let maxAgeDays = null
  if (maxAgeRaw !== undefined && maxAgeRaw !== null && String(maxAgeRaw).trim() !== '') {
    const n = Number(maxAgeRaw)
    if (Number.isFinite(n) && n > 0) maxAgeDays = n
    else if (n !== 0) console.error('[backup] invalid BACKUP_MAX_AGE_DAYS; age cleanup disabled')
  }
  return { keep, maxAgeDays }
}

export function cleanupBackups(dataDir, { keep = backupSettings().keep, maxAgeDays = null, now = Date.now() } = {}) {
  const dir = join(dataDir, 'backups')
  const files = listBackups(dataDir)
  if (!files.length) return { removed: 0 }
  const keepCount = Number.isFinite(keep) && keep >= 1 ? Math.floor(keep) : 1
  const newest = files[0].name
  let removed = 0
  const remove = (name) => {
    if (name === newest) return
    try {
      unlinkSync(join(dir, name))
      removed++
    } catch (err) {
      console.error('[backup] cleanup failed:', err?.message || err)
    }
  }
  for (const file of files.slice(keepCount)) remove(file.name)
  if (Number.isFinite(maxAgeDays) && maxAgeDays > 0) {
    const cutoff = now - maxAgeDays * 86400000
    for (const file of files) {
      if (file.name === newest) continue
      if (!existsSync(join(dir, file.name))) continue
      try {
        if (statSync(join(dir, file.name)).mtimeMs < cutoff) remove(file.name)
      } catch (err) {
        console.error('[backup] cleanup failed:', err?.message || err)
      }
    }
  }
  return { removed }
}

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
      const { keep, maxAgeDays } = backupSettings()
      const { removed } = cleanupBackups(dataDir, { keep, maxAgeDays })
      if (removed) console.log(`[backup] removed ${removed} old snapshot(s)`)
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

export function listBackups(dataDir) {
  const dir = join(dataDir, 'backups')
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => /^fitflow-\d{4}-\d{2}-\d{2}\.db$/.test(f))
    .map((name) => ({ name, size: statSync(join(dir, name)).size }))
    .sort((a, b) => b.name.localeCompare(a.name))
}
