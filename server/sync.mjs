// Record-level sync. Each user has a monotonically increasing revision counter; every
// pushed record or settings change is stamped with the new revision, so a device can
// pull only what changed since the revision it last saw.
import { transaction } from './db.mjs'

export const COLLECTIONS = ['logs', 'weightHistory', 'foodLog', 'customFoods', 'water', 'coachChat', 'savedMeals', 'checkins', 'bodyFatHistory', 'goals', 'measurements']
const SETTINGS_KEYS = ['profile', 'preferences', 'workouts', 'planSource']
const MAX_RECORD_BYTES = 64 * 1024
const MAX_PUSH_RECORDS = 3000
const MAX_SETTINGS_FUTURE_MS = 10 * 60 * 1000

/** Clamp client settings timestamps that are implausibly far in the future. */
function settingsTimestamp(value, now = Date.now()) {
  const n = Number(value) || now
  return n > now + MAX_SETTINGS_FUTURE_MS ? now : n
}

/** One-time move of a v4.0 whole-document state into records. */
export function migrateLegacyState(db, userId) {
  const legacy = db.prepare('SELECT data FROM states WHERE user_id = ?').get(userId)
  if (!legacy) return
  const user = db.prepare('SELECT rev, settings_rev FROM users WHERE id = ?').get(userId)
  const hasRecords = db.prepare('SELECT 1 FROM records WHERE user_id = ? LIMIT 1').get(userId)
  if (hasRecords || user.settings_rev) { db.prepare('DELETE FROM states WHERE user_id = ?').run(userId); return }
  let state
  try { state = JSON.parse(legacy.data) } catch { state = undefined }
  transaction(db, () => {
    const rev = user.rev + 1
    if (state && typeof state === 'object') {
      const insert = db.prepare('INSERT OR REPLACE INTO records (user_id, coll, id, data, rev, deleted) VALUES (?, ?, ?, ?, ?, 0)')
      for (const coll of COLLECTIONS) {
        for (const item of Array.isArray(state[coll]) ? state[coll] : []) {
          if (item && typeof item.id === 'string') insert.run(userId, coll, item.id.slice(0, 120), JSON.stringify(item), rev)
        }
      }
      const settings = Object.fromEntries(SETTINGS_KEYS.map((k) => [k, state[k]]))
      db.prepare('UPDATE users SET settings = ?, settings_updated = ?, settings_rev = ?, rev = ? WHERE id = ?').run(JSON.stringify(settings), Number(state.updatedAt) || Date.now(), rev, rev, userId)
    }
    db.prepare('DELETE FROM states WHERE user_id = ?').run(userId)
  })
}

export function pull(db, userId, since) {
  migrateLegacyState(db, userId)
  const user = db.prepare('SELECT rev, settings, settings_updated, settings_rev FROM users WHERE id = ?').get(userId)
  const rows = db.prepare('SELECT coll, id, data, deleted FROM records WHERE user_id = ? AND rev > ? ORDER BY rev').all(userId, since)
  return {
    rev: user.rev,
    settings: user.settings && user.settings_rev > since ? { data: JSON.parse(user.settings), updatedAt: user.settings_updated } : undefined,
    records: rows.map((r) => ({ coll: r.coll, id: r.id, data: r.deleted ? null : JSON.parse(r.data) })),
  }
}

export class SyncError extends Error { constructor(message, status = 400) { super(message); this.status = status; this.expose = true } }

export function push(db, userId, body) {
  const baseRev = body?.baseRev
  if (baseRev !== undefined && (!Number.isSafeInteger(baseRev) || baseRev < 0)) throw new SyncError('Invalid sync revision.')
  const records = Array.isArray(body?.records) ? body.records : []
  if (records.length > MAX_PUSH_RECORDS) throw new SyncError('Too many changes in one request.')
  const clean = records.map((r) => {
    if (!r || !COLLECTIONS.includes(r.coll) || typeof r.id !== 'string' || !r.id || r.id.length > 120) throw new SyncError('Invalid record.')
    if (r.coll === 'measurements' && r.data != null && (r.data.id !== r.id || !['waist','hip','chest','upperArm','thigh'].includes(r.data.kind) || typeof r.data.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.data.date) || !Number.isFinite(r.data.cm) || r.data.cm < 10 || r.data.cm > 300)) throw new SyncError('Invalid measurement.')
    const data = r.data === null || r.data === undefined ? null : JSON.stringify(r.data)
    if (data && data.length > MAX_RECORD_BYTES) throw new SyncError('A record is too large.')
    return { coll: r.coll, id: r.id, data }
  })
  let settings
  if (body?.settings) {
    const s = body.settings
    if (typeof s !== 'object' || typeof s.data !== 'object' || !s.data?.profile || !Array.isArray(s.data?.workouts)) throw new SyncError('Invalid settings.')
    settings = { data: JSON.stringify(Object.fromEntries(SETTINGS_KEYS.map((k) => [k, s.data[k]]))), updatedAt: settingsTimestamp(s.updatedAt) }
    if (settings.data.length > 512 * 1024) throw new SyncError('Settings are too large.')
  }
  if (!clean.length && !settings) return { rev: db.prepare('SELECT rev FROM users WHERE id = ?').get(userId).rev }
  migrateLegacyState(db, userId)
  return transaction(db, () => {
    const user = db.prepare('SELECT rev, settings_updated FROM users WHERE id = ?').get(userId)
    // Older clients omit baseRev and retain their existing protocol. New clients
    // must explicitly resolve same-record conflicts, including tombstones.
    if (baseRev !== undefined) {
      if (baseRev > user.rev) throw new SyncError('Sync revision changed. Review your local changes before retrying.', 409)
      const existing = db.prepare('SELECT rev,data,deleted FROM records WHERE user_id=? AND coll=? AND id=?')
      for (const r of clean) {
        const row = existing.get(userId,r.coll,r.id)
        if (row && row.rev > baseRev && (row.deleted ? null : row.data) !== r.data) {
          throw new SyncError('Another device changed a record. Review local changes before retrying.', 409)
        }
      }
    }
    const rev = user.rev + 1
    const upsert = db.prepare('INSERT INTO records (user_id, coll, id, data, rev, deleted) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(user_id, coll, id) DO UPDATE SET data = excluded.data, rev = excluded.rev, deleted = excluded.deleted')
    for (const r of clean) upsert.run(userId, r.coll, r.id, r.data, rev, r.data === null ? 1 : 0)
    // Settings are last-writer-wins by the client's change time. A stale push
    // (including from legacy clients without baseRev) is ignored non-destructively;
    // settingsApplied=false tells the client to pull the newer server settings.
    let settingsApplied = false
    let settingsUpdatedAt = user.settings_updated
    if (settings && settings.updatedAt >= user.settings_updated) {
      db.prepare('UPDATE users SET settings = ?, settings_updated = ?, settings_rev = ? WHERE id = ?').run(settings.data, settings.updatedAt, rev, userId)
      settingsApplied = true
      settingsUpdatedAt = settings.updatedAt
    }
    db.prepare('UPDATE users SET rev = ?, last_seen = ? WHERE id = ?').run(rev, Date.now(), userId)
    return { rev, settingsApplied, settingsUpdatedAt }
  })
}
