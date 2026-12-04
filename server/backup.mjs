// Daily consistent SQLite snapshots (VACUUM INTO), keeping the most recent BACKUP_KEEP files.
import { mkdirSync, readdirSync, statSync, unlinkSync, existsSync } from 'node:fs'
import { join } from 'node:path'

export function startBackups(db, dataDir) {
  const dir = join(dataDir, 'backups')
  const keep = Math.max(1, Number(process.env.BACKUP_KEEP || 14))
  mkdirSync(dir, { recursive: true })

  const run = () => {
    const name = `fitflow-${new Date().toISOString().slice(0, 10)}.db`
    const path = join(dir, name)
    try {
      if (!existsSync(path)) {
        db.exec(`VACUUM INTO '${path.replace(/'/g, "''")}'`)
        console.log(`[backup] wrote ${name}`)
      }
      const files = listBackups(dataDir)
      for (const f of files.slice(keep)) unlinkSync(join(dir, f.name))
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
