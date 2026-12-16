import { randomUUID } from 'node:crypto'
const fail = (status, message) => { throw Object.assign(new Error(message), { status }) }
export function familySchema(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS family_consent (
    owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY(owner_id,user_id));
    CREATE TABLE IF NOT EXISTS family_board (
    id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL, text TEXT NOT NULL, date TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS family_response (
    item_id TEXT NOT NULL REFERENCES family_board(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day TEXT NOT NULL, PRIMARY KEY(item_id,user_id,day));`)
}
function scope(db, user) {
  const own = db.prepare("SELECT id FROM users WHERE id=? AND suspended=0 AND sub_plan='family' AND pro_until>?").get(user.id, Date.now())
  const owner = own || db.prepare("SELECT o.id FROM family_members f JOIN users o ON o.id=f.owner_id JOIN users u ON u.email=f.email WHERE u.id=? AND u.verified=1 AND u.suspended=0 AND o.suspended=0 AND o.sub_plan='family' AND o.pro_until>? ORDER BY f.created_at LIMIT 1").get(user.id, Date.now())
  if (!owner) fail(403, 'An active family plan is required.')
  return owner.id
}
const joined = (db, owner, user) => !!db.prepare('SELECT 1 FROM family_consent WHERE owner_id=? AND user_id=?').get(owner,user)
export function familyBoard(db, user) {
  const owner = scope(db,user)
  if (!joined(db,owner,user.id)) return { joined: false, items: [] }
  const items = db.prepare('SELECT id,kind,text,date,done,author_id FROM family_board WHERE owner_id=? ORDER BY created_at DESC LIMIT 100').all(owner)
  return { joined: true, items: items.map(i => ({ id:i.id,kind:i.kind,text:i.text,date:i.date,done:!!i.done,canDelete:i.author_id===user.id || owner===user.id,
    responses: db.prepare('SELECT COUNT(*) AS n FROM family_response WHERE item_id=?').get(i.id).n,
    mine: db.prepare('SELECT day FROM family_response WHERE item_id=? AND user_id=?').all(i.id,user.id).map(r=>r.day) })) }
}
export function changeFamilyBoard(db,user,input) {
  if (!input || typeof input !== 'object') fail(400,'Invalid action.')
  const owner = scope(db,user)
  if (input.action === 'join') db.prepare('INSERT OR IGNORE INTO family_consent VALUES (?,?)').run(owner,user.id)
  else if (input.action === 'leave') {
    db.prepare('DELETE FROM family_response WHERE user_id=? AND item_id IN (SELECT id FROM family_board WHERE owner_id=?)').run(user.id,owner)
    db.prepare('DELETE FROM family_board WHERE owner_id=? AND author_id=?').run(owner,user.id)
    db.prepare('DELETE FROM family_consent WHERE owner_id=? AND user_id=?').run(owner,user.id)
  } else {
    if (!joined(db,owner,user.id)) fail(403,'Join the shared space first.')
    if (input.action === 'add') {
      if (!['shopping','invite','challenge'].includes(input.kind) || typeof input.text !== 'string' || !input.text.trim() || input.text.length>160) fail(400,'Enter 1–160 characters.')
      const date = input.date || ''
      if (input.kind !== 'shopping' && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date)) fail(400,'Choose a valid date.')
      if (db.prepare('SELECT COUNT(*) AS n FROM family_board WHERE owner_id=?').get(owner).n>=100) fail(409,'Remove old items first (100 item limit).')
      db.prepare('INSERT INTO family_board (id,owner_id,author_id,kind,text,date,created_at) VALUES (?,?,?,?,?,?,?)').run(randomUUID(),owner,user.id,input.kind,input.text.trim(),input.kind==='shopping'?'':date,Date.now())
    } else {
      if (typeof input.id !== 'string') fail(400,'Missing item.')
      const item = db.prepare('SELECT * FROM family_board WHERE id=? AND owner_id=?').get(input.id,owner)
      if (!item) fail(404,'Item not found.')
      if (input.action==='delete') {
        if (item.author_id!==user.id && owner!==user.id) fail(403,'Only the creator or owner can delete this item.')
        db.prepare('DELETE FROM family_board WHERE id=?').run(item.id)
      } else if (input.action==='done' && item.kind==='shopping' && typeof input.done==='boolean') db.prepare('UPDATE family_board SET done=? WHERE id=?').run(Number(input.done),item.id)
      else if (input.action==='respond' && item.kind!=='shopping') {
        const day = item.kind==='invite' ? 'accepted' : new Date().toISOString().slice(0,10)
        if (item.kind==='challenge' && day>item.date) fail(409,'This challenge has ended.')
        db.prepare('INSERT OR IGNORE INTO family_response VALUES (?,?,?)').run(item.id,user.id,day)
      } else if (input.action==='withdraw' && item.kind!=='shopping') {
        const day = item.kind==='invite' ? 'accepted' : new Date().toISOString().slice(0,10)
        db.prepare('DELETE FROM family_response WHERE item_id=? AND user_id=? AND day=?').run(item.id,user.id,day)
      } else fail(400,'Invalid action.')
    }
  }
  return familyBoard(db,user)
}
