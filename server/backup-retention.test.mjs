import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pruneBackups } from './backup.mjs'
test('backup retention bounds age across gaps, limits count, and leaves other files alone',()=>{
 const dir=mkdtempSync(join(tmpdir(),'fit-retention-'))
 try {
  const backups=join(dir,'backups');mkdirSync(backups)
  for(const name of ['fitflow-2026-11-02.db','fitflow-2026-12-07.db','fitflow-2026-12-08.db','fitflow-2026-12-20.db','fitflow-2026-12-21.db','operator-note.txt']) writeFileSync(join(backups,name),'synthetic')
  const now=new Date('2026-12-21T23:00:00Z')
  assert.deepEqual(pruneBackups(dir,now,'999').sort(),['fitflow-2026-11-02.db','fitflow-2026-12-07.db'])
  assert.deepEqual(pruneBackups(dir,now,'2'),['fitflow-2026-12-08.db'])
  assert.deepEqual(readdirSync(backups).sort(),['fitflow-2026-12-20.db','fitflow-2026-12-21.db','operator-note.txt'])
 }finally{rmSync(dir,{recursive:true,force:true})}
})
test('invalid retention configuration uses safe default; empty directory is innocuous',()=>{
 const dir=mkdtempSync(join(tmpdir(),'fit-retention-'))
 try { assert.deepEqual(pruneBackups(dir,new Date('2026-12-21T00:00:00Z'),'invalid'),[]) }
 finally{rmSync(dir,{recursive:true,force:true})}
})
