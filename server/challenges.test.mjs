import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openDatabase} from './db.mjs'
import {challengeSchema,listChallenges,changeChallenge} from './challenges.mjs'
const now=Date.parse('2026-12-13T09:00:00Z')
function setup(){const db=openDatabase(':memory:');challengeSchema(db);for(const id of ['a','b','c'])db.prepare('INSERT INTO users(id,email,pass_hash,salt,created_at) VALUES(?,?,?,?,?)').run(id,id+'@test.com','h','s',0);return db}
test('free private challenges: invite only, tie ranking, one check-in daily, undo and leave',()=>{
 const db=setup(),act=(u,x,t=now)=>changeChallenge(db,u,x,t)
 const c=act('a',{action:'create',title:'Move together',duration:7,nickname:'Oak'}).items[0]
 assert.equal(c.end,'2026-12-19');assert.equal(c.entries[0].days,0)
 assert.deepEqual(listChallenges(db,'b',now).items,[])
 assert.throws(()=>act('c',{action:'checkin',id:c.id}),{status:404})
 const joined=act('b',{action:'join',code:c.code,nickname:'Pine'}).items[0]
 assert.equal(joined.code,undefined);assert.equal(joined.entries.length,2)
 assert.equal(JSON.stringify(joined).includes('@test.com'),false)
 act('a',{action:'checkin',id:c.id});act('a',{action:'checkin',id:c.id})
 act('b',{action:'checkin',id:c.id});let board=listChallenges(db,'a',now).items[0]
 assert.deepEqual(board.entries.map(x=>[x.rank,x.days]),[[1,1],[1,1]])
 act('a',{action:'checkin',id:c.id},now+86400000)
 board=listChallenges(db,'b',now+86400000).items[0]
 assert.deepEqual(board.entries.map(x=>[x.rank,x.days]),[[1,2],[2,1]])
 act('b',{action:'undo',id:c.id});act('b',{action:'leave',id:c.id})
 assert.equal(listChallenges(db,'a',now).items[0].entries.length,1)
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM challenge_checkins WHERE user_id=?').get('b').n,0)
 assert.throws(()=>act('a',{action:'checkin',id:c.id},now+7*86400000),{status:409})
 db.close()
})
test('invitation rotation, creator authorization and account erasure',()=>{
 const db=setup(),act=(u,x)=>changeChallenge(db,u,x,now)
 const c=act('a',{action:'create',title:'Habit',duration:14,nickname:'Oak'}).items[0]
 assert.throws(()=>act('b',{action:'join',code:c.code,nickname:'b@test.com'}),{status:400})
 act('b',{action:'join',code:c.code,nickname:'Pine'})
 assert.throws(()=>act('b',{action:'delete',id:c.id}),{status:403})
 const rotated=act('a',{action:'rotate',id:c.id}).items[0]
 assert.notEqual(rotated.code,c.code)
 assert.throws(()=>act('c',{action:'join',code:c.code,nickname:'C'}),{status:404})
 act('c',{action:'join',code:rotated.code,nickname:'C'})
 db.prepare('DELETE FROM users WHERE id=?').run('a')
 assert.equal(listChallenges(db,'b',now).items.length,0)
 db.close()
})
