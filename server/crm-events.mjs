import { createHash, createHmac, randomUUID } from 'node:crypto'

const TYPES = new Set(['signup', 'verified', 'login', 'active', 'trial', 'support', 'subscription', 'order', 'refund', 'consent', 'withdraw', 'reset'])
const DAY_MS = 86400000

export function crmSchema(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS crm_outbox (id TEXT PRIMARY KEY, body TEXT NOT NULL, created_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, next_at INTEGER NOT NULL)`)
}

export function crmConfigured(env = process.env) {
  const url = env?.CRM_EVENTS_URL
  const secret = env?.CRM_EVENT_SECRET
  const mode = env?.CRM_MODE
  if (!url && !secret && !mode) return false
  const urlOk = typeof url === 'string' && url.startsWith('https://') && url.endsWith('/mail-center/events/fit')
  const secretOk = typeof secret === 'string' && secret.length >= 32
  const modeOk = mode === 'test' || mode === 'live'
  if (!urlOk || !secretOk || !modeOk) throw new Error('CRM events configuration incomplete')
  return true
}

export function crmCustomer(userId) {
  return createHash('sha256').update('okifit/' + userId).digest('hex').slice(0, 32)
}

export function crmEmit(db, type, userId, extra = {}, env = process.env, now = Date.now()) {
  try {
    let configured = false
    try { configured = crmConfigured(env) } catch { configured = false }
    if (!configured) return null
    if (typeof type !== 'string' || !TYPES.has(type)) return null
    if (typeof userId !== 'string' || !userId) return null
    const ex = extra && typeof extra === 'object' ? extra : {}
    const key = typeof ex.key === 'string' ? ex.key : randomUUID()
    const id = type + '_' + createHash('sha256').update(type + '/' + userId + '/' + key).digest('hex').slice(0, 40)
    let money = {}
    if (type === 'order' || type === 'refund') {
      const currency = String(ex.currency).toUpperCase()
      if (!/^[A-Z]{3}$/.test(currency)) return null
      if (!Number.isSafeInteger(ex.cents) || ex.cents <= 0) return null
      if (ex.payment === undefined || ex.payment === null) return null
      const payment = String(ex.payment).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100)
      if (!payment) return null
      money = { currency, cents: ex.cents, payment }
    }
    const body = { id, type, customer: crmCustomer(userId), time: now, mode: env.CRM_MODE, ...money }
    const count = db.prepare('SELECT COUNT(*) AS n FROM crm_outbox').get().n
    if (count >= 1000) {
      db.prepare('DELETE FROM crm_outbox WHERE rowid IN (SELECT rowid FROM crm_outbox ORDER BY created_at ASC, rowid ASC LIMIT ?)').run(count - 999)
    }
    db.prepare('INSERT OR IGNORE INTO crm_outbox (id, body, created_at, attempts, next_at) VALUES (?, ?, ?, 0, ?)').run(id, JSON.stringify(body), now, now)
    return body
  } catch {
    return null
  }
}

let flushRunning = false

export async function crmFlush(db, { env = process.env, fetchImpl = globalThis.fetch, now = () => Date.now() } = {}) {
  let configured = false
  try { configured = crmConfigured(env) } catch { configured = false }
  if (!configured) return { sent: 0, failed: 0, dropped: 0 }
  if (flushRunning) return { sent: 0, failed: 0, dropped: 0, busy: true }
  flushRunning = true
  try {
    const expired = db.prepare('DELETE FROM crm_outbox WHERE created_at < ?').run(now() - 3 * DAY_MS)
    let sent = 0, failed = 0, dropped = Number(expired.changes || 0)
    const rows = db.prepare('SELECT id, body, attempts FROM crm_outbox WHERE next_at <= ? ORDER BY created_at, rowid LIMIT 50').all(now())
    for (const row of rows) {
      // Account deletion may have purged this queued activity during an earlier awaited send.
      if(!db.prepare('SELECT 1 FROM crm_outbox WHERE id=?').get(row.id))continue
      const t = String(now())
      const signature = createHmac('sha256', env.CRM_EVENT_SECRET).update(t + '.' + row.body).digest('hex')
      let status
      try {
        const res = await fetchImpl(env.CRM_EVENTS_URL, {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(10000),
          headers: {
            'Content-Type': 'application/json',
            'X-Event-Time': t,
            'X-Event-Signature': signature,
          },
          body: row.body,
        })
        status = Number(res?.status)
      } catch {
        const attempts = Number(row.attempts || 0) + 1
        db.prepare('UPDATE crm_outbox SET attempts = ?, next_at = ? WHERE id = ?').run(attempts, now() + Math.min(30000 * 2 ** attempts, 3600000), row.id)
        failed++
        continue
      }
      if (status >= 200 && status < 300) {
        db.prepare('DELETE FROM crm_outbox WHERE id = ?').run(row.id)
        sent++
      } else if (status === 429 || status >= 500) {
        const attempts = Number(row.attempts || 0) + 1
        db.prepare('UPDATE crm_outbox SET attempts = ?, next_at = ? WHERE id = ?').run(attempts, now() + Math.min(30000 * 2 ** attempts, 3600000), row.id)
        failed++
      } else {
        db.prepare('DELETE FROM crm_outbox WHERE id = ?').run(row.id)
        dropped++
      }
    }
    return { sent, failed, dropped }
  } finally {
    flushRunning = false
  }
}

export function startCrm(db, env = process.env) {
  let configured = false
  try { configured = crmConfigured(env) } catch { configured = false }
  if (!configured) return
  setInterval(() => { crmFlush(db, { env }).catch(() => {}) }, 30000).unref()
}
