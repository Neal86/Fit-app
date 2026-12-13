import {describe,expect,it} from 'vitest'
import {musclesFor,muscleActivity} from './lib/muscles'
import type {WorkoutLog} from './types'
const now=Date.parse('2026-12-12T12:00:00Z')
const log=(completedAt:string,done=true):WorkoutLog=>({id:completedAt,workoutId:'w',title:'w',startedAt:completedAt,completedAt,duration:30,calories:100,completedExerciseIds:['bench'],sets:[{exerciseId:'bench',setIndex:0,done}]})
describe('muscle activity',()=>{
 it('maps known muscles and never fabricates unknown matches',()=>{expect(musclesFor('bench')).toContain('chest');expect(musclesFor('goblet-squat-2')).toContain('quads');expect(musclesFor('unknown')).toEqual([])})
 it('counts only completed sets in the previous seven days',()=>{const r=muscleActivity([log('2026-12-11T12:00:00Z'),log('2026-12-01T12:00:00Z'),log('2026-12-12T10:00:00Z',false),log('2026-12-13T00:00:00Z')],now);expect(r.chest.sets).toBe(1);expect(r.chest.last).toBe(Date.parse('2026-12-11T12:00:00Z'));expect(r.quads.sets).toBe(0)})
})
