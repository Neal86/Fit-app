// Record-level sync. Each user has a monotonically increasing revision counter; every
// pushed record or settings change is stamped with the new revision, so a device can
// pull only what changed since the revision it last saw.
import { transaction } from './db.mjs'
import { isDeepStrictEqual } from 'node:util'

// Compare JSON values structurally: retries may reorder object keys.
const sameData = (a, b) => a === b || (a !== null && b !== null && isDeepStrictEqual(JSON.parse(a), JSON.parse(b)))

export const COLLECTIONS = ['logs', 'weightHistory', 'foodLog', 'customFoods', 'water', 'coachChat', 'savedMeals', 'checkins', 'bodyFatHistory', 'goals', 'measurements']
const SETTINGS_KEYS = ['profile', 'preferences', 'workouts', 'planSource']
const MAX_RECORD_BYTES = 64 * 1024
const MAX_PUSH_RECORDS = 3000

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

export class SyncError extends Error { constructor(message, status = 400, code) { super(message); this.status = status; this.expose = true; this.code=code } }

export function push(db, userId, body) {
  const owner=db.prepare('SELECT suspended FROM users WHERE id=?').get(userId)
  if(!owner)throw new SyncError('Your session expired. Please sign in again.',401)
  if(owner.suspended)throw new SyncError('Account access is suspended.',403)
  if(body?.accountId!==undefined && body.accountId!==userId)throw new SyncError('Offline data belongs to a different account. Export it before switching.',409,'account_binding_required')
  const unbound=body?.accountId===undefined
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
    settings = { data: JSON.stringify(Object.fromEntries(SETTINGS_KEYS.map((k) => [k, s.data[k]]))) }
    if (settings.data.length > 512 * 1024) throw new SyncError('Settings are too large.')
  }
  if (!clean.length && !settings) return { rev: db.prepare('SELECT rev FROM users WHERE id = ?').get(userId).rev }
  migrateLegacyState(db, userId)
  return transaction(db, () => {
    const user = db.prepare('SELECT rev, settings, settings_rev, settings_updated FROM users WHERE id = ?').get(userId)
    if (!user) throw new SyncError('Your session expired. Please sign in again.',401)
    if (baseRev !== undefined && baseRev > user.rev) throw new SyncError('Sync revision changed. Review your local changes before retrying.', 409)
    // Unbound clients may read and replay exact existing data only. A new ID,
    // mutation, settings or tombstone cannot prove which account created it.
    // A new token for the same email does not prove ownership of the old payload.
    const existing = db.prepare('SELECT rev,data,deleted FROM records WHERE user_id=? AND coll=? AND id=?')
    const upgrade = 'Update okifit to sync changes to existing cloud data. Export local data before updating.'
    const bindingRequired=()=>new SyncError('This offline data has no verified account ID. Export a local backup, update okifit, then sign in again. No changes were uploaded.',409,'sync_upgrade_required')
    const changes = []
    for (const r of clean) {
      const row = existing.get(userId,r.coll,r.id)
      if (unbound && (!row || !sameData(row.deleted ? null : row.data,r.data))) throw bindingRequired()
      if (row && !sameData(row.deleted ? null : row.data, r.data) && (baseRev === undefined || row.rev > baseRev)) {
        throw new SyncError(baseRev === undefined ? upgrade : 'Another device changed a record. Review local changes before retrying.', 409)
      }
      if (!row && r.data === null && baseRev === undefined) throw new SyncError(upgrade, 409)
      if (!row || !sameData(row.deleted ? null : row.data, r.data)) changes.push(r)
    }
    const settingsChanged = !!settings && !sameData(user.settings, settings.data)
    if (unbound && settingsChanged) throw bindingRequired()
    if (settingsChanged && user.settings_rev && (baseRev === undefined || user.settings_rev > baseRev)) {
      throw new SyncError(baseRev === undefined ? upgrade : 'Another device changed your settings. Review local changes before retrying.', 409)
    }
    if (!changes.length && !settingsChanged) return { rev: user.rev, settingsApplied: false }
    const rev = user.rev + 1
    const upsert = db.prepare('INSERT INTO records (user_id, coll, id, data, rev, deleted) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(user_id, coll, id) DO UPDATE SET data = excluded.data, rev = excluded.rev, deleted = excluded.deleted')
    for (const r of changes) upsert.run(userId, r.coll, r.id, r.data, rev, r.data === null ? 1 : 0)
    // Revisions, not untrusted device clocks, determine settings concurrency.
    // Timestamp remains a compatibility/display field; the monotonic server revision
    // determines which settings are returned in deltas.
    const settingsApplied = settingsChanged
    if (settingsChanged) {
      const time = Date.now()
      const stamp = Math.max(time, Math.min(time, Number(user.settings_updated) || 0) + 1)
      db.prepare('UPDATE users SET settings = ?, settings_updated = ?, settings_rev = ? WHERE id = ?').run(settings.data, stamp, rev, userId)
    }
    db.prepare('UPDATE users SET rev = ?, last_seen = ? WHERE id = ?').run(rev, Date.now(), userId)
    return { rev, settingsApplied }
  })
}
