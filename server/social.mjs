import { randomBytes } from 'node:crypto'

export function socialSchema(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS social_profiles (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    nickname TEXT NOT NULL DEFAULT '', opted_in INTEGER NOT NULL DEFAULT 0,
    invite_code TEXT NOT NULL UNIQUE);
    CREATE TABLE IF NOT EXISTS referrals (
    invitee_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    inviter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL);`)
}
export function socialProfile(db, userId) {
  db.prepare('INSERT OR IGNORE INTO social_profiles (user_id, invite_code) VALUES (?, ?)').run(userId, randomBytes(12).toString('hex'))
  const row = db.prepare('SELECT nickname, opted_in, invite_code FROM social_profiles WHERE user_id = ?').get(userId)
  const invited = db.prepare('SELECT COUNT(*) AS n FROM referrals WHERE inviter_id = ?').get(userId).n
  return { nickname: row.nickname, optedIn: !!row.opted_in, inviteCode: row.invite_code, invited }
}
export function updateSocial(db, userId, body) {
  const nickname = typeof body.nickname === 'string' ? body.nickname.trim() : ''
  if (typeof body.optedIn !== 'boolean' || (body.optedIn && (!nickname || nickname.length > 30 || /[\p{C}<>@]/u.test(nickname)))) {
    const error = new Error('Choose a public nickname of 1–30 characters, without email or markup.'); error.status = 400; error.expose = true; throw error
  }
  socialProfile(db, userId)
  db.prepare('UPDATE social_profiles SET nickname = ?, opted_in = ? WHERE user_id = ?').run(nickname.slice(0, 30), body.optedIn ? 1 : 0, userId)
  return socialProfile(db, userId)
}
export function recordReferral(db, invitee, code) {
  if (typeof code !== 'string' || !/^[a-f0-9]{24}$/.test(code)) return
  const inviter = db.prepare('SELECT user_id FROM social_profiles WHERE invite_code = ?').get(code)?.user_id
  if (!inviter || inviter === invitee) return
  db.prepare('INSERT OR IGNORE INTO referrals (invitee_id, inviter_id, created_at) VALUES (?, ?, ?)').run(invitee, inviter, Date.now())
}
export function trainingDays(logs, start, end) {
  return new Set(logs.filter(l => l && typeof l.completedAt === 'string' && Number.isFinite(Date.parse(l.completedAt)) && Date.parse(l.completedAt) >= start && Date.parse(l.completedAt) <= end && Number(l.duration) >= 1 && ((Array.isArray(l.completedExerciseIds) && l.completedExerciseIds.length > 0) || (Array.isArray(l.sets) && l.sets.some(s => s?.done)))).map(l => new Date(l.completedAt).toISOString().slice(0, 10))).size
}
export function leaderboard(db, userId, now = Date.now()) {
  const monday = new Date(now); monday.setUTCHours(0,0,0,0); monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7)
  const rows = db.prepare(`SELECT p.user_id, p.nickname, r.data FROM social_profiles p JOIN records r ON r.user_id=p.user_id
    WHERE p.opted_in=1 AND r.coll='logs' AND r.deleted=0`).all()
  const grouped = new Map()
  for (const row of rows) {
    const item = grouped.get(row.user_id) ?? { nickname: row.nickname, self: row.user_id === userId, logs: [] }
    try { item.logs.push(JSON.parse(row.data)) } catch { /* skip corrupt historic records */ }
    grouped.set(row.user_id, item)
  }
  const sorted = [...grouped.values()].map(({ logs, ...item }) => ({ ...item, days: trainingDays(logs, +monday, now) })).filter(x => x.days > 0).sort((a,b) => b.days-a.days || a.nickname.localeCompare(b.nickname))
  const ranked = sorted.map((row,i) => ({ ...row, rank: sorted.findIndex(x => x.days === row.days) + 1, position: i+1 }))
  return { week: monday.toISOString().slice(0,10), entries: ranked.slice(0,100), mine: ranked.find(x=>x.self) ?? null }
}
