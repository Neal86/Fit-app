import { describe, it, expect } from 'vitest'
import { achievements } from './lib/social'
import type { WorkoutLog } from './types'
describe('achievement eligibility',()=>{
 it('counts real completed sessions once and never awards empty sessions',()=>{
  const log={id:'a',duration:20,completedExerciseIds:['squat']} as WorkoutLog
  expect(achievements([log,log,{...log,id:'empty',completedExerciseIds:[]}])[0]).toEqual({goal:1,count:1,unlocked:true})
  expect(achievements([log])[1].unlocked).toBe(false)
  expect(achievements([]).some(a=>a.unlocked)).toBe(false)
 })
})
