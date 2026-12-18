import { describe, expect, it } from 'vitest'
import { createInitialState } from './data'
import { applyPull, buildPush, diffRecords, settingsChanged, type Pending } from './lib/sync'
import { translate, translateContent, exerciseName } from './i18n'
import { ZH } from './i18n/zh'
import { EXERCISES } from './lib/training'
import { EXERCISE_INFO } from './lib/exerciseInfo'
import { FOODS, searchFoods } from './lib/foods'
import type { AppState } from './types'

const food = (id: string, kcal = 100) => ({ id, date: '2026-12-01', meal: 'lunch' as const, name: id, kcal, protein: 1, carbs: 1, fat: 1, createdAt: '2026-12-01T00:00:00Z' })
const base = (): AppState => ({ ...createInitialState(), foodLog: [food('a'), food('b')] })

describe('incremental sync', () => {
  it('reports only added, changed and removed records', () => {
    const prev = base()
    const next = { ...prev, foodLog: [prev.foodLog[0], food('c')], water: [{ id: 'w', date: '2026-12-01', ml: 250 }] }
    expect(diffRecords(prev, next).map((k) => k.replace('\u0000', ':')).sort()).toEqual(['foodLog:b', 'foodLog:c', 'water:w'])
    expect(settingsChanged(prev, next)).toBe(false)
    expect(settingsChanged(prev, { ...prev, profile: { ...prev.profile, name: 'x' } })).toBe(true)
  })
  it('builds a push with deletions as null', () => {
    const s = base()
    const pending: Pending = { settings: 1, records: { 'foodLog\u0000a': 1, 'foodLog\u0000gone': 2 } }
    const body = buildPush(s, pending)
    expect(body.records).toEqual([{ coll: 'foodLog', id: 'a', data: s.foodLog[0] }, { coll: 'foodLog', id: 'gone', data: null }])
    expect(body.settings?.data.profile).toBe(s.profile)
  })
  it('sends baseRev for revision-aware pushes and omits it for legacy pushes', () => {
    const s = base()
    const pending: Pending = { settings: 0, records: { 'foodLog\u0000a': 1 } }
    expect(buildPush(s, pending, 0).baseRev).toBe(0)
    expect(buildPush(s, pending, 7).baseRev).toBe(7)
    expect('baseRev' in buildPush(s, pending)).toBe(false)
  })
  it('keeps pending local settings and ignores older remote settings', () => {
    const s = { ...base(), settingsUpdatedAt: 10 }
    const pending: Pending = { settings: 1, records: {} }
    const next = applyPull(s, {
      rev: 6,
      records: [],
      settings: { data: { ...s, profile: { ...s.profile, name: 'Remote' } }, updatedAt: 20 },
    }, pending)
    expect(next.profile.name).toBe(s.profile.name)
    expect(next.settingsUpdatedAt).toBe(10)
    const noPending = applyPull(s, {
      rev: 6,
      records: [],
      settings: { data: { ...s, profile: { ...s.profile, name: 'Remote' } }, updatedAt: 20 },
    }, { settings: 0, records: {} })
    expect(noPending.profile.name).toBe('Remote')
    expect(noPending.settingsUpdatedAt).toBe(20)
  })
  it('applies remote changes but keeps unsent local edits', () => {
    const s = { ...base(), settingsUpdatedAt: 10 }
    const pending: Pending = { settings: 0, records: { 'foodLog\u0000b': 1 } }
    const next = applyPull(s, {
      rev: 5,
      records: [{ coll: 'foodLog', id: 'a', data: null }, { coll: 'foodLog', id: 'b', data: food('b', 999) }, { coll: 'foodLog', id: 'z', data: food('z') }],
      settings: { data: { ...s, profile: { ...s.profile, name: 'Remote' } }, updatedAt: 20 },
    }, pending)
    expect(next.foodLog.map((f) => [f.id, f.kcal])).toEqual([['b', 100], ['z', 100]])
    expect(next.profile.name).toBe('Remote')
    const older = applyPull(s, { rev: 6, records: [], settings: { data: { ...s, profile: { ...s.profile, name: 'Old' } }, updatedAt: 5 } }, pending)
    expect(older.profile.name).toBe(s.profile.name)
  })
})

describe('translations', () => {
  it('keeps every placeholder in the Chinese text', () => {
    for (const [en, zh] of Object.entries(ZH)) {
      const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join()
      expect(vars(zh), en).toBe(vars(en))
    }
  })
  it('translates UI, content and exercise names', () => {
    expect(translate('zh', '{n} min', { n: 5 })).toBe('5 分钟')
    expect(translate('en', '{n} min', { n: 5 })).toBe('5 min')
    expect(translate('zh', 'Untranslated thing')).toBe('Untranslated thing')
    expect(translateContent('zh', 'Full Body A B')).toBe('全身训练 A B')
    expect(translateContent('zh', '30 sec hard')).toBe('30 秒冲刺')
    expect(exerciseName('zh', 'db-press', 'Dumbbell Bench Press')).toBe('哑铃卧推')
  })
  it('has a guide for every library exercise', () => {
    for (const e of EXERCISES) expect(EXERCISE_INFO[e.id], e.id).toBeDefined()
  })
  it('finds foods by Chinese name', () => {
    expect(searchFoods('牛肉面').map((f) => f.id)).toContain('beef-noodle-soup')
    expect(new Set(FOODS.map((f) => f.id)).size).toBe(FOODS.length)
  })
})
