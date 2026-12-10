import { timingSafeEqual } from 'node:crypto'
export const nativeConfigured = () => !!process.env.REVENUECAT_SECRET_KEY
export function nativeSchema(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS native_entitlements (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL, store TEXT NOT NULL, checked_at INTEGER NOT NULL, cancelled INTEGER NOT NULL DEFAULT 0);`)
  if (!db.prepare('PRAGMA table_info(native_entitlements)').all().some(c => c.name === 'cancelled')) db.exec('ALTER TABLE native_entitlements ADD COLUMN cancelled INTEGER NOT NULL DEFAULT 0')
}
export function nativeEntitlement(db, id, now = Date.now()) {
  const row = db.prepare('SELECT * FROM native_entitlements WHERE user_id = ?').get(id)
  // Fail closed after one day without revalidation, even for lifetime entitlements.
  return row && row.expires_at > now && row.checked_at > now-86400000 ? { pro: true, renews: row.expires_at, store: row.store, cancelled: !!row.cancelled } : undefined
}
function failure(message, status=502) { const e=new Error(message); e.status=status; e.expose=true; return e }
export function verifyNativeWebhook(header) {
  const secret = process.env.REVENUECAT_WEBHOOK_SECRET
  if (!secret) throw failure('Native billing is not configured.',503)
  const a=Buffer.from(String(header || '')), b=Buffer.from(`Bearer ${secret}`)
  if (a.length !== b.length || !timingSafeEqual(a,b)) throw failure('Invalid webhook authorization.',401)
}
export function verifiedEntitlement(subscriber, now=Date.now()) {
  const ent = subscriber?.entitlements?.[process.env.REVENUECAT_ENTITLEMENT || 'pro']
  if (!ent) return { expires: 0, store: '' }
  const sub = subscriber.subscriptions?.[ent.product_identifier]
  if (sub?.is_sandbox && process.env.REVENUECAT_ALLOW_SANDBOX !== '1') return { expires: 0, store: '' }
  const expires = ent.expires_date === null ? now+86400000 : Date.parse(ent.expires_date)
  return { expires: Number.isFinite(expires) ? expires : 0, store: String(sub?.store || 'store').slice(0,40), cancelled: !!sub?.unsubscribe_detected_at }
}
const pending = new Map()
export async function refreshNative(db, userId, force=false) {
  if (!nativeConfigured()) return
  const row=db.prepare('SELECT checked_at FROM native_entitlements WHERE user_id=?').get(userId)
  if (!force && row?.checked_at > Date.now()-300000) return
  if (pending.has(userId)) return pending.get(userId)
  const task = (async () => {
    const base=process.env.REVENUECAT_API_BASE || 'https://api.revenuecat.com/v1'
    const res=await fetch(`${base}/subscribers/${encodeURIComponent(userId)}`, { headers: { Authorization: `Bearer ${process.env.REVENUECAT_SECRET_KEY}`, Accept:'application/json' }, signal:AbortSignal.timeout(15000) })
    if (!res.ok) throw failure('Could not verify your store subscription. Try again.')
    const body=await res.json()
    if (!body.subscriber || typeof body.subscriber !== 'object') throw failure('Invalid subscription response.')
    const { expires, store, cancelled }=verifiedEntitlement(body.subscriber)
    db.prepare('INSERT INTO native_entitlements (user_id, expires_at, store, checked_at, cancelled) VALUES (?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET expires_at=excluded.expires_at, store=excluded.store, checked_at=excluded.checked_at, cancelled=excluded.cancelled').run(userId,expires,store,Date.now(),cancelled ? 1 : 0)
  })()
  pending.set(userId,task)
  try { await task } finally { pending.delete(userId) }
}
