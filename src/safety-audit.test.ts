// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { createInitialState } from './data'
import { activateAccount, detachDeletedAccount, initializeOwner, legacyOwner, ownsAccount } from './lib/accountScope'
import { buildPush, maxPendingCounter, type Pending } from './lib/sync'
import { isPristine, migrate } from './lib/storage'
import { toCsv } from './lib/csv'
import type { AppState } from './types'

const pending = (): Pending => ({ settings: 4, records: { 'water\u0000w': 9 } })
const state = (name: string) => ({ ...createInitialState(), profile: { ...createInitialState().profile, name, onboardingComplete: true }, water: [{ id: 'w', date: '2026-12-16', ml: 250 }] })
beforeEach(()=>localStorage.clear())

describe('account scope and offline recovery',()=>{
 it('guest first upload adopts guest data and binds its owner',()=>{
  initializeOwner(localStorage,undefined,true)
  const a=activateAccount(localStorage,'A@example.invalid',{state:state('Guest'),pending:pending(),rev:0})
  expect(a.firstUpload).toBe(true)
  expect(a.state.profile.name).toBe('Guest')
  expect(ownsAccount(localStorage,'a@example.invalid')).toBe(true)
 })
 it('switching A → B sends no A records; returning to A recovers its pending edits and rev',()=>{
  initializeOwner(localStorage,'a@example.invalid',false)
  const b=activateAccount(localStorage,'b@example.invalid',{state:state('A'),pending:pending(),rev:7})
  expect(b.firstUpload).toBe(false)
  expect(b.state.water).toEqual([])
  expect(b.pending.records).toEqual({})
  expect(b.rev).toBe(0)
  const a=activateAccount(localStorage,'a@example.invalid',{state:state('B'),pending:pending(),rev:3})
  expect(a.state.profile.name).toBe('A')
  expect(a.pending).toEqual(pending())
  expect(a.rev).toBe(7)
 })
 it('legacy unknown owner does not upload without consent; deleted account does not auto-reupload local data',()=>{
  initializeOwner(localStorage,undefined,false)
  expect(legacyOwner(localStorage)).toBe(true)
  expect(()=>activateAccount(localStorage,'a@example.invalid',{state:state('Legacy'),pending:pending(),rev:0})).toThrow()
  activateAccount(localStorage,'a@example.invalid',{state:state('Legacy'),pending:pending(),rev:0},true)
  detachDeletedAccount(localStorage,'a@example.invalid')
  const a=activateAccount(localStorage,'a@example.invalid',{state:state('Deleted'),pending:pending(),rev:0})
  expect(a.firstUpload).toBe(false)
  expect(a.state.water).toEqual([])
 })
 it('persisted counters resume above outstanding changes and push includes known revision',()=>{
  expect(maxPendingCounter(pending())).toBe(9)
  expect(buildPush(state('A'),pending(),7).baseRev).toBe(7)
  expect(isPristine({...createInitialState(),water:[{id:'w',date:'2026-12-16',ml:10}]})).toBe(false)
 })
})
describe('export',()=>{
 it('CSV escapes formulas, tab-prefixed formulas, numeric values, commas, quotes and CR',()=>{
  const s=state('A')
  const names=['=1+1','-1+2',' \t@SUM(1,2)','\t=1','a\rb','Hello, "world"']
  const foodLog=names.map((name,i)=>({id:String(i),date:'2026-12-16',meal:'lunch' as const,name,kcal:100,protein:1,carbs:1,fat:1,createdAt:'2026-12-16T00:00:00Z'}))
  const csv=toCsv({...s,foodLog},'food')
  for(const name of ["'=1+1","'-1+2","' \t@SUM(1,2)","'\t=1",'"a\rb"','"Hello, ""world"""']) expect(csv).toContain(name)
  expect(csv).toContain(',100,1,1,1,')
 })
 it('JSON backup roundtrip retains every record collection and local-only health arrays',()=>{
  const original=createInitialState()
  const collections=['logs','weightHistory','foodLog','customFoods','water','coachChat','savedMeals','checkins','bodyFatHistory','goals','measurements','healthSteps','healthDaily'] as const
  // Shape-only synthetic sentinel values; migration is deliberately schema tolerant.
  const s={...original,...Object.fromEntries(collections.map(k=>[k,[{id:k,date:'2026-12-16',synthetic:true}]]))} as AppState
  const restored=migrate(JSON.parse(JSON.stringify(s)))!
  for(const k of collections) expect(restored[k],k).toEqual(s[k])
  expect(restored.profile).toEqual(s.profile)
  expect(restored.workouts).toEqual(s.workouts)
 })
})
