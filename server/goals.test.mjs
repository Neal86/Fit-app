import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openDatabase} from './db.mjs'
import {push,pull} from './sync.mjs'
test('goal and body-fat collections sync privately and support deletion',()=>{
 const db=openDatabase(':memory:')
 for(const id of ['a','b'])db.prepare('INSERT INTO users (id,email,pass_hash,salt,created_at) VALUES (?,?,?,?,?)').run(id,id+'@test.com','x','y',0)
 push(db,'a',{accountId:'a',baseRev:0,records:[{coll:'goals',id:'g',data:{id:'g',kind:'bmi',target:24.5}},{coll:'bodyFatHistory',id:'f',data:{id:'f',percent:20,source:'manual'}}]})
 assert.equal(pull(db,'a',0).records.length,2)
 assert.equal(pull(db,'b',0).records.length,0)
 assert.throws(()=>push(db,'a',{records:[{coll:'bodyFatHistory',id:'f',data:null}]}),{status:409})
 push(db,'a',{accountId:'a',baseRev:pull(db,'a',0).rev,records:[{coll:'bodyFatHistory',id:'f',data:null}]})
 assert.equal(pull(db,'a',0).records.find(x=>x.id==='f').data,null)
 db.close()
})
