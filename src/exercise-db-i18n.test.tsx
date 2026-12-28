// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

vi.hoisted(() => {
  if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
    const matchMedia = (query: string) => ({
      matches: false, media: query, onchange: null,
      addListener: () => undefined, removeListener: () => undefined,
      addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false,
    })
    Object.defineProperty(window, 'matchMedia', { writable: true, configurable: true, value: matchMedia })
  }
})

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => false } }))
vi.mock('@capacitor/app', () => ({ App: { addListener: vi.fn() } }))
vi.mock('@capacitor/haptics', () => ({ Haptics: { impact: vi.fn() }, ImpactStyle: { Medium: 'MEDIUM' } }))
vi.mock('@capacitor/network', () => ({ Network: { addListener: vi.fn() } }))
vi.mock('@capacitor/status-bar', () => ({ StatusBar: { setStyle: vi.fn(), setBackgroundColor: vi.fn() }, Style: { Light: 'LIGHT' } }))

import { MemoryRouter } from 'react-router-dom'
import { StoreProvider } from './store'
import { createInitialState } from './data'
import { STORAGE_KEY } from './lib/storage'
import { exerciseName } from './i18n'
import { ZH_EXDB } from './i18n/zh-exdb'
import { loadExerciseDb, resetExerciseDbCache, searchExerciseDb, type DbExercise } from './lib/exerciseDb'
import { cachedDbI18n, loadExerciseDbI18n, resetExerciseDbI18nCache, type DbI18n } from './lib/exerciseDbI18n'
import { ExerciseDetailSheet } from './components/exercise/ExerciseDetailSheet'

const index = JSON.parse(readFileSync(resolve(process.cwd(), 'public/exercise-db/index.json'), 'utf8')) as { exercises: DbExercise[] }
const readLang = (lang: 'zh' | 'es') => {
  const p = resolve(process.cwd(), `public/exercise-db/i18n/${lang}.json`)
  return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as DbI18n) : undefined
}

const ID = 'fdb-all-fours-quad-stretch'
const EN = 'All Fours Quad Stretch'
const ZH_FIXTURE: DbI18n = { [ID]: { name: '四点跪姿股四头肌拉伸', steps: ['双手双膝撑地。', '向后抓住一侧脚踝。', '保持后换边。'] } }

function stubFetch(i18n: Partial<Record<'zh' | 'es', DbI18n>>) {
  const fn = vi.fn(async (url: string) => {
    if (url.endsWith('/exercise-db/index.json')) return { ok: true, json: async () => index }
    const m = /\/exercise-db\/i18n\/(zh|es)\.json$/.exec(url)
    const data = m ? i18n[m[1] as 'zh' | 'es'] : undefined
    return data ? { ok: true, json: async () => data } : { ok: false, status: 404, json: async () => ({}) }
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

function seed(language: 'en' | 'zh' | 'es') {
  const state = createInitialState()
  state.profile = { ...state.profile, name: 'Sam', onboardingComplete: true }
  state.preferences = { ...state.preferences, language }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  return state
}

beforeEach(() => { localStorage.clear(); sessionStorage.clear() })
afterEach(() => {
  cleanup()
  resetExerciseDbCache()
  resetExerciseDbI18nCache()
  vi.unstubAllGlobals()
})

describe('exercise library in Chinese and Spanish', () => {
  it.each(['zh', 'es'] as const)('has %s names and steps for every library move', (lang) => {
    const data = readLang(lang)
    expect(data, `public/exercise-db/i18n/${lang}.json`).toBeTruthy()
    for (const e of index.exercises) {
      const entry = data![e.id]
      expect(entry, e.id).toBeTruthy()
      expect(entry.name.trim().length, e.id).toBeGreaterThan(0)
      expect(entry.steps, e.id).toHaveLength(e.steps.length)
      if (lang === 'zh') expect(entry.name, e.id).toMatch(/[\u4e00-\u9fff]/)
      else expect(entry.name, e.id).not.toMatch(/[\u4e00-\u9fff]/)
    }
  })

  it('keeps the hand-picked Chinese names', () => {
    const data = readLang('zh')!
    for (const [id, name] of Object.entries(ZH_EXDB)) expect(data[`fdb-${id}`]?.name, id).toBe(name)
  })

  it('names library moves from the loaded file and falls back to English before it loads', async () => {
    stubFetch({ zh: ZH_FIXTURE })
    expect(exerciseName('zh', `${ID}-2`, EN)).toBe(EN)
    await loadExerciseDbI18n('zh')
    expect(cachedDbI18n('zh', `${ID}-2`)?.name).toBe(ZH_FIXTURE[ID].name)
    expect(exerciseName('zh', `${ID}-2`, EN)).toBe(ZH_FIXTURE[ID].name)
    expect(exerciseName('en', ID, EN)).toBe(EN)
  })

  it('never fetches a translation file for English and survives a failed load', async () => {
    const fetchFn = stubFetch({})
    expect(await loadExerciseDbI18n('en')).toBeUndefined()
    expect(fetchFn).not.toHaveBeenCalled()
    expect(await loadExerciseDbI18n('es')).toBeUndefined()
    expect(exerciseName('es', ID, EN)).toBe(EN)
  })

  it('shows translated steps in the exercise sheet for a library move', async () => {
    stubFetch({ zh: ZH_FIXTURE })
    const state = seed('zh')
    const exercise = { ...state.workouts[0].exercises[0], id: ID, name: EN }
    render(
      <MemoryRouter>
        <StoreProvider>
          <ExerciseDetailSheet exercise={exercise} onClose={() => undefined} />
        </StoreProvider>
      </MemoryRouter>,
    )
    expect(await screen.findByText(ZH_FIXTURE[ID].steps[0])).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: ZH_FIXTURE[ID].name })).toBeInTheDocument()
  })

  it('finds library moves by their Spanish name regardless of case and accents', async () => {
    stubFetch({ es: { [ID]: { name: 'Estiramiento de cuádriceps en cuadrupedia', steps: ['a', 'b', 'c'] } } })
    const db = await loadExerciseDb()
    await loadExerciseDbI18n('es')
    const alias = (id: string) => cachedDbI18n('es', id)?.name
    for (const q of ['estiramiento cuadriceps', 'CuÁdriceps']) {
      const hits = searchExerciseDb(db, q, { equipment: 'gym', level: 'Advanced', alias, limit: 200 })
      expect(hits.map((e) => e.id), q).toContain(ID)
    }
  })
})
