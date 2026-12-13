import {describe,expect,it} from 'vitest'
import {applyWatchCommand} from './lib/watch'
import {createInitialState} from './data'
import type {ActiveSession} from './types'
describe('watch set commands',()=>{it('rejects stale, duplicate and mismatched commands',()=>{
 const w=createInitialState().workouts[0],e=w.exercises[0]
 const s:ActiveSession={workoutId:w.id,workoutSnapshot:w,startedAt:123,pausedMs:0,notes:'',sets:[{exerciseId:e.id,setIndex:0,done:false},{exerciseId:e.id,setIndex:1,done:false}]}
 const cmd={sessionKey:'123',exerciseId:e.id,setIndex:0}
 expect(applyWatchCommand(s,{...cmd,sessionKey:'old'})).toBe(s)
 expect(applyWatchCommand(s,{...cmd,setIndex:1})).toBe(s)
 const changed=applyWatchCommand(s,cmd)!
 expect(changed.sets[0].done).toBe(true)
 expect(changed.sets[1].done).toBe(false)
 expect(applyWatchCommand(changed,cmd)).toBe(changed)
 expect(applyWatchCommand({...s,pausedAt:456},cmd)?.sets[0].done).toBe(false)
})})
