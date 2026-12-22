import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
test('signed webhook and delayed HTTP sync: adversarial route replay/isolation',()=>{
 const f=fileURLToPath(new URL('../scripts/qa-http-adversarial-2049.mjs',import.meta.url))
 const result=spawnSync(process.execPath,[f],{encoding:'utf8',timeout:45000})
 assert.equal(result.status,0,result.stdout+'\n'+result.stderr)
 assert.match(result.stdout,/"passed":10,"total":10/)
 console.log(result.stdout)
})
