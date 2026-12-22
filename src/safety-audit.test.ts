// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { createInitialState } from './data'
import { activateAccount, bindExistingSession, detachDeletedAccount, initializeOwner, legacyOwner, ownsAccount, unboundBackupExports } from './lib/accountScope'
import { buildPush, maxPendingCounter, pullConflicts, settingsOf, type Pending } from './lib/sync'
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
  expect(activateAccount(localStorage,'a@example.invalid',{state:state('Legacy'),pending:pending(),rev:0},true).firstUpload).toBe(false)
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

describe('sync and local deletion retention boundaries',()=>{
 it('does not silently advance the revision over a new overlapping edit while the request is in flight',()=>{
  const local=state('A')
  const sent=buildPush(local,pending(),3)
  const remote={rev:5,records:[{coll:'water' as const,id:'w',data:{id:'w',ml:999}}]}
  expect(pullConflicts(remote,pending(),sent)).toBe(true)
  expect(pullConflicts({rev:4,records:sent.records},pending(),sent)).toBe(false)
  expect(pullConflicts({rev:4,records:[],settings:{data:settingsOf(state('Other')),updatedAt:1}},pending(),sent)).toBe(true)
  expect(pullConflicts({rev:4,records:[],settings:{data:settingsOf(local),updatedAt:1}},pending(),sent)).toBe(false)
 })
 it('does not create an inaccessible snapshot for a deleted account when switching away',()=>{
  initializeOwner(localStorage,'a@example.invalid',false)
  detachDeletedAccount(localStorage,'a@example.invalid')
  const b=activateAccount(localStorage,'b@example.invalid',{state:state('Deleted'),pending:pending(),rev:0})
  expect(b.state.water).toEqual([])
  expect(Object.keys(localStorage).filter(k=>k.includes('snapshot')&&k.includes('deleted%3A'))).toEqual([])
 })
})

describe('immutable account generation',()=>{
 it('same email after remote deletion never adopts old pending queue or local snapshot',()=>{
  initializeOwner(localStorage,undefined,true)
  activateAccount(localStorage,'a@example.invalid',{state:state('Old'),pending:pending(),rev:0},false,'id-old')
  const old={state:state('Old'),pending:pending(),rev:8}
  const next=activateAccount(localStorage,'a@example.invalid',old,false,'id-new')
  expect(next.state.water).toEqual([])
  expect(next.pending.records).toEqual({})
  expect(next.rev).toBe(0)
  expect(ownsAccount(localStorage,'a@example.invalid','id-new')).toBe(true)
  expect(buildPush(old.state,old.pending,old.rev,'id-old').accountId).toBe('id-old')
 })
 it('even a valid existing token cannot prove mailbox-only queue ownership; isolated backup remains local',()=>{
  initializeOwner(localStorage,'a@example.invalid',false)
  expect(bindExistingSession(localStorage,'a@example.invalid','id-verified')).toBe(false)
  const local={state:state('A'),pending:pending(),rev:5}
  const next=activateAccount(localStorage,'a@example.invalid',local,false,'id-verified')
  expect(next.firstUpload).toBe(false)
  expect(next.pending.records).toEqual({})
  expect(next.state.water).toEqual([])
  expect(JSON.parse(localStorage.getItem('fitflow-account-snapshot-v1:account%3Aa%40example.invalid')!).state.water).toEqual(local.state.water)
  expect(unboundBackupExports(localStorage)[0].water).toEqual(local.state.water)
  expect(bindExistingSession(localStorage,'a@example.invalid','id-verified')).toBe(true)
  expect(activateAccount(localStorage,'a@example.invalid',next,false,'id-new').state.water).toEqual([])
 })
 it('missing ownership marker with nonpristine data and account ID is ambiguous, not implicitly bound',()=>{
  initializeOwner(localStorage,'a@example.invalid',false,'id-new')
  expect(legacyOwner(localStorage)).toBe(true)
  expect(bindExistingSession(localStorage,'a@example.invalid','id-new')).toBe(false)
  const local={state:state('Old'),pending:pending(),rev:5}
  expect(()=>activateAccount(localStorage,'a@example.invalid',local,false,'id-new')).toThrow()
  const next=activateAccount(localStorage,'a@example.invalid',local,true,'id-new')
  expect(next.state.water).toEqual([])
  expect(next.firstUpload).toBe(false)
 })
})

describe('unbound backup recovery scope',()=>{
 it('exports only unbound snapshots, keeps corrupt backups intact, excludes immutable account snapshots',()=>{
  const snapshot=(name:string)=>JSON.stringify({state:state(name),pending:pending(),rev:5})
  localStorage.clear()
  localStorage.setItem('fitflow-account-snapshot-v1:account%3Aa%40example.invalid',snapshot('Mailbox'))
  localStorage.setItem('fitflow-account-snapshot-v1:legacy-unknown',snapshot('Unknown'))
  localStorage.setItem('fitflow-account-snapshot-v1:account-id%3Abound',snapshot('Bound'))
  localStorage.setItem('fitflow-account-snapshot-v1:account%3Abad','broken')
  const exports=unboundBackupExports(localStorage)
  expect(exports.map(s=>s.profile.name).sort()).toEqual(['Mailbox','Unknown'])
  expect(localStorage.getItem('fitflow-account-snapshot-v1:account%3Abad')).toBe('broken')
  expect(localStorage.getItem('fitflow-account-snapshot-v1:account-id%3Abound')).not.toBeNull()
  localStorage.clear()
 })
})
