import {describe,it,expect} from 'vitest'
import {EXERCISES} from './lib/training'
import {motionPoses} from './lib/motionPoses'
describe('exercise illustrations',()=>{
 it('covers every built-in exercise and both poses have valid coordinates',()=>{
  for(const e of EXERCISES){const pair=motionPoses[e.id];expect(pair,e.id).toHaveLength(2);for(const p of pair){for(const a of [p.head,p.body,p.arm,p.leg,p.arm2,p.leg2].filter(Boolean)){expect(a!.length%2).toBe(0);expect(a!.every(Number.isFinite)).toBe(true)}}}
 })
})
