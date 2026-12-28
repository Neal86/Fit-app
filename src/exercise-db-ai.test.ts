import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  canonicalExerciseName, findDbExerciseByName, loadExerciseDb, resetExerciseDbCache, searchExerciseDb, type DbExercise,
} from './lib/exerciseDb'
import { EXERCISES, sanitizePlan } from './lib/training'
import { exerciseName } from './i18n'
import { ZH_EXDB } from './i18n/zh-exdb'

const index = JSON.parse(readFileSync(resolve(process.cwd(), 'public/exercise-db/index.json'), 'utf8')) as { exercises: DbExercise[] }

async function loadRealIndex() {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => index })))
  return loadExerciseDb()
}

afterEach(() => {
  resetExerciseDbCache()
  vi.unstubAllGlobals()
})

describe('AI plans use the exercise library (FIT-PEER-04)', () => {
  it('normalises names: case, punctuation, brackets and plurals', () => {
    expect(canonicalExerciseName('Seated Cable Rows')).toBe(canonicalExerciseName('seated cable row'))
    expect(canonicalExerciseName('Push-Ups (wide)')).toBe('push up')
    expect(canonicalExerciseName('Press')).toBe('press')
  })

  it('finds library moves by name only after the library is loaded', async () => {
    expect(findDbExerciseByName('Zottman Curl')).toBeUndefined()
    await loadRealIndex()
    expect(findDbExerciseByName('Zottman Curl')?.id).toBe('fdb-zottman-curl')
    expect(findDbExerciseByName('zottman curls')?.id).toBe('fdb-zottman-curl')
    expect(findDbExerciseByName('Seated Cable Row')?.id).toBe('fdb-seated-cable-rows')
    expect(findDbExerciseByName('Moonwalk Backflip Press')).toBeUndefined()
  })

  it('gives AI exercises library ids, category and load type when no built-in move matches', async () => {
    await loadRealIndex()
    const builtIn = EXERCISES[0]
    const plan = sanitizePlan([
      { title: 'Arms', day: 'Monday', kind: 'strength', exercises: [
        { name: 'Zottman Curl', sets: 3, reps: '10-12' },
        { name: 'Zottman Curl', sets: 2, reps: '12' },
        { name: builtIn.name, sets: 3, reps: '8' },
        { name: 'Moonwalk Backflip Press', sets: 3, reps: '8' },
      ] },
    ], { weightKg: 75, level: 'Intermediate' })!
    const ex = plan[0].exercises
    expect(ex[0]).toMatchObject({ id: 'fdb-zottman-curl', name: 'Zottman Curl', category: 'Arms', weighted: true })
    expect(ex[1].id).toBe('fdb-zottman-curl-2')
    expect(ex[2].id).toBe(builtIn.id)
    expect(ex[3].id).toBe('moonwalk-backflip-press')
  })

  it('keeps working (plain names) when the library is not loaded', () => {
    const plan = sanitizePlan([{ title: 'Arms', exercises: [{ name: 'Zottman Curl' }] }], { weightKg: 75, level: 'Beginner' })!
    expect(plan[0].exercises[0].id).toBe('zottman-curl')
  })
})

describe('Chinese names for common library moves', () => {
  it('every Chinese name points at a real library exercise', () => {
    const ids = new Set(index.exercises.map((e) => e.id))
    const missing = Object.keys(ZH_EXDB).filter((k) => !ids.has(`fdb-${k}`))
    expect(missing).toEqual([])
    expect(Object.keys(ZH_EXDB).length).toBeGreaterThanOrEqual(200)
  })

  it('shows the Chinese name in zh and the English name otherwise, also for repeated ids', () => {
    expect(exerciseName('zh', 'fdb-zottman-curl-2', 'Zottman Curl')).toBe(ZH_EXDB['zottman-curl'])
    expect(exerciseName('en', 'fdb-zottman-curl', 'Zottman Curl')).toBe('Zottman Curl')
    expect(exerciseName('zh', 'fdb-some-rare-move', 'Some Rare Move')).toBe('Some Rare Move')
  })

  it('library search matches Chinese names through the alias hook', async () => {
    const db = await loadRealIndex()
    const alias = (id: string) => ZH_EXDB[id.slice(4)]
    const hits = searchExerciseDb(db, ZH_EXDB['goblet-squat'], { equipment: 'gym', level: 'Advanced', alias })
    expect(hits[0]?.id).toBe('fdb-goblet-squat')
  })

  it('latin search words must start a word', async () => {
    const db = await loadRealIndex()
    const hits = searchExerciseDb(db, 'row', { equipment: 'gym', level: 'Advanced', limit: 200 })
    expect(hits.length).toBeGreaterThan(5)
    expect(hits.some((e) => /narrow/i.test(e.name) && !/\brow/i.test(e.name))).toBe(false)
  })
})
