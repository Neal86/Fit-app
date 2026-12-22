import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
test('multiprocess 2219 isolated regression',()=>{
 const f=fileURLToPath(new URL('../scripts/qa-multiprocess-2219.mjs',import.meta.url))
 const result=spawnSync(process.execPath,[f],{encoding:'utf8',timeout:45000})
 assert.equal(result.status,0,result.stdout+'\n'+result.stderr)
 assert.match(result.stdout,/"passed":11,"total":11/)
 console.log(result.stdout)
})
