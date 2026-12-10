import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDatabase } from './db.mjs'
import { familySchema, familyBoard, changeFamilyBoard } from './family.mjs'
import { addFamilyMember, removeFamilyMember } from './billing.mjs'
function setup() {
 const db=openDatabase(':memory:');familySchema(db)
 for(const id of ['a','b','c']) db.prepare('INSERT INTO users (id,email,pass_hash,salt,created_at) VALUES (?,?,?,?,?)').run(id,`${id}@test.com`,'hash','salt',0)
 db.prepare("UPDATE users SET sub_plan='family',pro_until=? WHERE id='a'").run(Date.now()+86400000)
 addFamilyMember(db,{id:'a'},'b@test.com')
 return db
}
test('family sharing requires active membership and explicit consent; no private data is returned',()=>{
 const db=setup(),a={id:'a'},b={id:'b'},c={id:'c'}
 assert.throws(()=>familyBoard(db,c),{status:403})
 assert.deepEqual(familyBoard(db,b),{joined:false,items:[]})
 assert.throws(()=>changeFamilyBoard(db,b,{action:'add',kind:'shopping',text:'Eggs'}),{status:403})
 changeFamilyBoard(db,a,{action:'join'});changeFamilyBoard(db,b,{action:'join'})
 const board=changeFamilyBoard(db,a,{action:'add',kind:'shopping',text:'Eggs'})
 const id=board.items[0].id
 const shared=familyBoard(db,b)
 assert.equal(shared.items[0].text,'Eggs'); assert.equal(shared.items[0].canDelete,false)
 assert.equal(JSON.stringify(shared).includes('author_id'),false);assert.equal(JSON.stringify(shared).includes('@test.com'),false)
 assert.throws(()=>changeFamilyBoard(db,b,{action:'delete',id}),{status:403})
 assert.equal(changeFamilyBoard(db,b,{action:'done',id,done:true}).items[0].done,true)
 db.prepare("UPDATE users SET pro_until=0 WHERE id='a'").run()
 assert.throws(()=>familyBoard(db,b),{status:403});db.close()
})
test('removal revokes access immediately and re-invitation requires fresh consent',()=>{
 const db=setup(),a={id:'a'},b={id:'b'}
 changeFamilyBoard(db,b,{action:'join'});changeFamilyBoard(db,b,{action:'add',kind:'shopping',text:'Milk'})
 removeFamilyMember(db,a,'b@test.com');assert.throws(()=>familyBoard(db,b),{status:403})
 addFamilyMember(db,a,'b@test.com');assert.equal(familyBoard(db,b).joined,false)
 changeFamilyBoard(db,a,{action:'join'});assert.equal(familyBoard(db,a).items.length,0);db.close()
})
test('challenge check-in is idempotent, reversible, scoped; opting out erases contributions',()=>{
 const db=setup(),a={id:'a'},b={id:'b'}
 changeFamilyBoard(db,a,{action:'join'});changeFamilyBoard(db,b,{action:'join'})
 const id=changeFamilyBoard(db,a,{action:'add',kind:'challenge',text:'Walk together',date:'2030-01-01'}).items[0].id
 changeFamilyBoard(db,b,{action:'respond',id})
 assert.equal(changeFamilyBoard(db,b,{action:'respond',id}).items[0].responses,1)
 assert.equal(changeFamilyBoard(db,b,{action:'withdraw',id}).items[0].responses,0)
 changeFamilyBoard(db,b,{action:'respond',id});changeFamilyBoard(db,b,{action:'leave'})
 assert.equal(familyBoard(db,a).items[0].responses,0)
 assert.throws(()=>changeFamilyBoard(db,a,{action:'respond',id:'missing'}),{status:404})
 assert.throws(()=>changeFamilyBoard(db,a,{action:'add',kind:'invite',text:'Walk',date:'2026-02-31'}),{status:400})
 db.close()
})
