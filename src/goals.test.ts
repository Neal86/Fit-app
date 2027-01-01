import { describe,it,expect } from 'vitest'
import { createInitialState } from './data'
import { bmi,goalResult,cardLines,allGoals,currentGoalValue } from './lib/goals'
import { migrate,mergeStates } from './lib/storage'
import { applyPull,diffRecords } from './lib/sync'
import type { PersonalGoal } from './types'
const goal:PersonalGoal={id:'g',kind:'weight',start:85,target:75,started:'2026-01-01'}
const state=()=>{const s=createInitialState();s.weightHistory=[{id:'a',date:'2026-01-01',weightKg:85},{id:'b',date:'2026-02-01',weightKg:75}];return s}
describe('goal achievements',()=>{
 it('calculates BMI from SI units without treating it as body fat',()=>{
  expect(bmi(75,175)).toBeCloseTo(24.4897959);expect(bmi(75,0)).toBeUndefined();expect(bmi(NaN,175)).toBeUndefined()
  expect(currentGoalValue(state(),'bodyFat')).toBeUndefined()
 })
 it('recognizes both loss and gain from logged evidence and excludes future/earlier records',()=>{
  const s=state();expect(goalResult(s,goal,'2026-02-01')?.achieved?.value).toBe(75)
  expect(goalResult(s,goal,'2026-01-10')?.achieved).toBeUndefined()
  expect(goalResult(s,{...goal,started:'2026-03-01'},'2026-03-02')?.achieved).toBeUndefined()
  s.weightHistory=[{id:'c',date:'2026-02-01',weightKg:70}]
  expect(goalResult(s,{...goal,start:65,target:70},'2026-02-01')?.achieved?.value).toBe(70)
 })
 it('uses raw BMI thresholds and fixed goal-start height',()=>{
  const s=state();s.profile.heightCm=195;s.weightHistory=[{id:'c',date:'2026-02-01',weightKg:75.2}]
  const g:PersonalGoal={...goal,kind:'bmi',start:28,target:24.5,heightCm:175}
  expect(goalResult(s,g,'2026-02-01')?.achieved).toBeUndefined()
  s.weightHistory[0].weightKg=75
  expect(goalResult(s,g,'2026-02-01')?.achieved?.value).toBeCloseTo(24.4898)
 })
 it('requires real body fat entries and preserves source',()=>{
  const s=state(),g:PersonalGoal={...goal,kind:'bodyFat',start:25,target:20}
  expect(goalResult(s,g)?.achieved).toBeUndefined()
  s.bodyFatHistory=[{id:'fat',date:'2026-02-01',percent:20,source:'device'}]
  const result=goalResult(s,g)!;expect(result.achieved?.source).toBe('device')
  expect(cardLines(result,{values:true,chart:false,elapsed:false},false).source).toContain('device')
  s.bodyFatHistory=[];expect(goalResult(s,g)?.achieved).toBeUndefined()
 })
 it('tracks waist only, keeps the historical first achievement and converts share units',()=>{
  const s=state(),g:PersonalGoal={...goal,kind:'waist',start:88,target:84}
  s.measurements=[
    {id:'earlier',date:'2025-12-31',kind:'waist',cm:80},
    {id:'a',date:'2026-01-03',kind:'waist',cm:87},
    {id:'hip',date:'2026-01-04',kind:'hip',cm:82},
    {id:'hit',date:'2026-01-05',kind:'waist',cm:84},
    {id:'last',date:'2026-01-06',kind:'waist',cm:85},
    {id:'future',date:'2099-01-01',kind:'waist',cm:70},
  ]
  expect(currentGoalValue(s,'waist')).toBe(85)
  const r=goalResult(s,g,'2026-01-06')!
  expect(r.achieved?.date).toBe('2026-01-05')
  expect(r.current).toBe(85)
  expect(r.history.map(point=>point.value)).toEqual([87,84,85])
  expect(cardLines(r,{values:true,chart:true,elapsed:false},false,true).detail).toBe('34.6 → 33.1 in')
  expect(cardLines(r,{values:false,chart:false,elapsed:false},false).detail).toBe('Every step counts')
  expect(goalResult(s,{...g,start:82,target:85},'2026-01-06')?.achieved?.value).toBe(87)
 })
 it('hidden values never enter shared titles, details or metadata',()=>{
  const result=goalResult(state(),goal,'2026-02-01')!
  const hidden=JSON.stringify(cardLines(result,{values:false,chart:false,elapsed:false},false))
  expect(hidden).not.toMatch(/85|75|weight|BMI|fat|32 days/i)
  expect(cardLines(result,{values:true,chart:true,elapsed:true},true).detail).toBe('85.0 → 75.0 kg')
  expect(cardLines(result,{values:true,chart:false,elapsed:false},false,true).detail).toContain('lb')
 })
 it('recognizes existing profile targets but does not invent completed goals from profile weight alone',()=>{
  const s=state();s.profile.targetWeightKg=75;expect(allGoals(s)).toHaveLength(1)
  s.weightHistory=[];expect(allGoals(s)).toHaveLength(0)
 })
 it('migrates old backups and syncs new records and deletions',()=>{
  const old={...createInitialState(),bodyFatHistory:undefined,goals:undefined}
  const s=migrate(old)!;expect(s.bodyFatHistory).toEqual([]);expect(s.goals).toEqual([])
  const next={...s,goals:[goal],bodyFatHistory:[{id:'fat',date:'2026-02-01',percent:20,source:'manual' as const}]}
  expect(diffRecords(s,next)).toContain('goals\u0000g')
  const pulled=applyPull(s,{rev:1,records:[{coll:'goals',id:'g',data:goal},{coll:'bodyFatHistory',id:'fat',data:next.bodyFatHistory[0]}]},{settings:0,records:{}})
  expect(pulled.goals).toEqual([goal]);expect(pulled.bodyFatHistory).toHaveLength(1)
  expect(mergeStates({...next,goals:[],deleted:['g']},pulled).goals).toEqual([])
 })
})
