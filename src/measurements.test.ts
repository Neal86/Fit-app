import {describe,expect,it} from 'vitest'
import {createInitialState} from './data'
import {migrate} from './lib/storage'
import {applyPull,buildPush,diffRecords} from './lib/sync'
import type {Measurement} from './types'
describe('measurement records',()=>{it('migrates old states and syncs additions and deletion',()=>{
 const base=createInitialState()
 const old:Partial<typeof base>={...base};delete old.measurements
 expect(migrate(old)?.measurements).toEqual([])
 const m:Measurement={id:'a',date:'2026-12-12',kind:'waist',cm:85}
 const next={...base,measurements:[m]}
 const keys=diffRecords(base,next);expect(keys).toHaveLength(1)
 const push=buildPush(next,{settings:0,records:{[keys[0]]:1}})
 expect(push.records[0].data).toEqual(m)
 const pulled=applyPull(base,{rev:1,records:push.records},{settings:0,records:{}})
 expect(pulled.measurements).toEqual([m])
 expect(applyPull(pulled,{rev:2,records:[{coll:'measurements',id:'a',data:null}]},{settings:0,records:{}}).measurements).toEqual([])
})})
