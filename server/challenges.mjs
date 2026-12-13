import { randomBytes, randomUUID } from 'node:crypto'
import { transaction } from './db.mjs'
const fail=(status,message)=>{throw Object.assign(new Error(message),{status,expose:true})}
const utcDay=(ms)=>new Date(ms).toISOString().slice(0,10)
const dayOffset=(day,n)=>utcDay(Date.parse(day)+n*86400000)
const nick=(value)=>{
 if(typeof value!=='string'||!value.trim()||value.trim().length>30||/[\p{C}<>@]/u.test(value))fail(400,'Choose a nickname of 1–30 characters without email or markup.')
 return value.trim()
}
export function challengeSchema(db){
 db.exec(`CREATE TABLE IF NOT EXISTS challenges(
  id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE, title TEXT NOT NULL, start_day TEXT NOT NULL, end_day TEXT NOT NULL, duration INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS challenge_members(
  challenge_id TEXT NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, nickname TEXT NOT NULL,
  PRIMARY KEY(challenge_id,user_id));
 CREATE TABLE IF NOT EXISTS challenge_checkins(
  challenge_id TEXT NOT NULL, user_id TEXT NOT NULL, day TEXT NOT NULL,
  PRIMARY KEY(challenge_id,user_id,day),
  FOREIGN KEY(challenge_id,user_id) REFERENCES challenge_members(challenge_id,user_id) ON DELETE CASCADE);
 CREATE INDEX IF NOT EXISTS challenge_members_user ON challenge_members(user_id);`)
}
export function listChallenges(db,userId,now=Date.now()){
 const day=utcDay(now)
 const rows=db.prepare('SELECT c.* FROM challenges c JOIN challenge_members m ON m.challenge_id=c.id WHERE m.user_id=? ORDER BY c.start_day DESC,c.id LIMIT 100').all(userId)
 return {today:day,items:rows.map(c=>{
  const members=db.prepare(`SELECT m.user_id,m.nickname,COUNT(k.day) AS days
   FROM challenge_members m LEFT JOIN challenge_checkins k ON k.challenge_id=m.challenge_id AND k.user_id=m.user_id AND k.day>=? AND k.day<=? AND k.day<=?
   WHERE m.challenge_id=? GROUP BY m.user_id,m.nickname ORDER BY days DESC,m.nickname,m.user_id`).all(c.start_day,c.end_day,day,c.id)
  const entries=members.map(m=>({nickname:m.nickname,days:m.days,rank:members.findIndex(x=>x.days===m.days)+1,self:m.user_id===userId}))
  return {id:c.id,title:c.title,start:c.start_day,end:c.end_day,duration:c.duration,code:c.owner_id===userId?c.code:undefined,owner:c.owner_id===userId,
   status:day<c.start_day?'upcoming':day>c.end_day?'ended':'active',
   checked:!!db.prepare('SELECT 1 FROM challenge_checkins WHERE challenge_id=? AND user_id=? AND day=?').get(c.id,userId,day),
   entries}
 })}
}
export function changeChallenge(db,userId,input,now=Date.now()){
 if(!input||typeof input!=='object')fail(400,'Invalid challenge action.')
 const day=utcDay(now)
 return transaction(db,()=>{
  if(input.action==='create'){
   if(![7,14,30].includes(input.duration)||typeof input.title!=='string'||!input.title.trim()||input.title.length>80||/[\p{C}<>]/u.test(input.title))fail(400,'Enter a title and choose 7, 14 or 30 days.')
   const nickname=nick(input.nickname)
   if(db.prepare('SELECT COUNT(*) AS n FROM challenges WHERE owner_id=?').get(userId).n>=30)fail(409,'Delete older challenges first (30 limit).')
   if(db.prepare('SELECT COUNT(*) AS n FROM challenge_members WHERE user_id=?').get(userId).n>=100)fail(409,'Leave older challenges first.')
   const id=randomUUID(),code=randomBytes(16).toString('hex')
   db.prepare('INSERT INTO challenges VALUES (?,?,?,?,?,?,?)').run(id,userId,code,input.title.trim(),day,dayOffset(day,input.duration-1),input.duration)
   db.prepare('INSERT INTO challenge_members VALUES (?,?,?)').run(id,userId,nickname)
  }else if(input.action==='join'){
   if(typeof input.code!=='string'||! /^[a-f0-9]{32}$/.test(input.code))fail(400,'Invalid invitation code.')
   const c=db.prepare('SELECT * FROM challenges WHERE code=?').get(input.code)
   if(!c||day>c.end_day)fail(404,'Invitation unavailable or challenge ended.')
   const nickname=nick(input.nickname)
   if(!db.prepare('SELECT 1 FROM challenge_members WHERE challenge_id=? AND user_id=?').get(c.id,userId)){
    if(db.prepare('SELECT COUNT(*) AS n FROM challenge_members WHERE challenge_id=?').get(c.id).n>=50)fail(409,'This challenge is full.')
    if(db.prepare('SELECT COUNT(*) AS n FROM challenge_members WHERE user_id=?').get(userId).n>=100)fail(409,'Leave older challenges first.')
    db.prepare('INSERT INTO challenge_members VALUES (?,?,?)').run(c.id,userId,nickname)
   }
  }else{
   const c=db.prepare('SELECT c.* FROM challenges c JOIN challenge_members m ON c.id=m.challenge_id WHERE c.id=? AND m.user_id=?').get(typeof input.id==='string'?input.id:'',userId)
   if(!c)fail(404,'Challenge not found.')
   if(input.action==='delete'){
    if(c.owner_id!==userId)fail(403,'Only the creator can delete this challenge.')
    db.prepare('DELETE FROM challenges WHERE id=?').run(c.id)
   }else if(input.action==='leave'){
    if(c.owner_id===userId)fail(409,'Creators can delete their challenge instead.')
    db.prepare('DELETE FROM challenge_members WHERE challenge_id=? AND user_id=?').run(c.id,userId)
   }else if(input.action==='rotate'){
    if(c.owner_id!==userId)fail(403,'Only the creator can replace the invitation.')
    db.prepare('UPDATE challenges SET code=? WHERE id=?').run(randomBytes(16).toString('hex'),c.id)
   }else if(input.action==='checkin'||input.action==='undo'){
    if(day<c.start_day||day>c.end_day)fail(409,'Challenge is not active.')
    if(input.action==='checkin')db.prepare('INSERT OR IGNORE INTO challenge_checkins VALUES (?,?,?)').run(c.id,userId,day)
    else db.prepare('DELETE FROM challenge_checkins WHERE challenge_id=? AND user_id=? AND day=?').run(c.id,userId,day)
   }else fail(400,'Invalid challenge action.')
  }
  return listChallenges(db,userId,now)
 })
}
