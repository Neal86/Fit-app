// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useMemo, useState, type ComponentType } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { StoreContext, type Store } from './storeContext'
import { createInitialState } from './data'
import { translate } from './i18n'
import { FOOD_DB_URL, loadFoodDb, loadFoodNames, parseFoodDb, resetFoodDb, rowToFood, searchFoodDb, type FoodDbRow } from './lib/foodDb'
import type { AppState } from './types'

const raw = JSON.parse(readFileSync(resolve('public', 'data', 'usda-foods.json'), 'utf8'))
const db = parseFoodDb(raw)
const NutritionRef: { current: ComponentType | null } = { current: null }

beforeAll(async () => {
  if (typeof window.matchMedia !== 'function') {
    window.matchMedia = ((query: string) => ({ matches: false, media: query, onchange: null, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false })) as typeof window.matchMedia
  }
  NutritionRef.current = (await import('./pages/Nutrition')).default
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
  resetFoodDb()
})

describe('USDA food database file', () => {
  it('has thousands of foods with sane per-100 g values and a source note', () => {
    expect(raw.meta.source).toMatch(/USDA FoodData Central/)
    expect(db.rows.length).toBeGreaterThan(6000)
    for (const r of db.rows) {
      expect(r[1].length).toBeGreaterThan(1)
      expect(r[3]).toBeGreaterThanOrEqual(0)
      expect(r[3]).toBeLessThanOrEqual(910)
      expect(r[4] + r[5] + r[6]).toBeLessThanOrEqual(101)
      expect(r[11]).toBeGreaterThan(0)
      expect(db.categories[r[2]]).toBeTruthy()
    }
    expect(new Set(db.rows.map((r) => r[0])).size).toBe(db.rows.length)
  })
})

describe('searchFoodDb', () => {
  it('ranks the plain food first and needs every word', () => {
    const banana = searchFoodDb(db, 'banana')
    expect(banana[0].name.toLowerCase().startsWith('banana')).toBe(true)
    const breast = searchFoodDb(db, 'chicken breast roasted')
    expect(breast.length).toBeGreaterThan(0)
    for (const f of breast) for (const w of ['chicken', 'breast', 'roasted']) expect(f.name.toLowerCase()).toContain(w)
    expect(searchFoodDb(db, 'b')).toEqual([])
    expect(searchFoodDb(db, 'zzqxnotafood')).toEqual([])
    expect(searchFoodDb(db, 'rice', 5)).toHaveLength(5)
  })

  it('turns a row into one household portion', () => {
    const row: FoodDbRow = [1, 'Test food, raw', 0, 200, 10, 20, 5, 1, 2, 30, '1 cup (150 g)', 150]
    expect(rowToFood(row)).toEqual({ id: 'usda-1', name: 'Test food, raw', servingLabel: '1 cup (150 g)', servingGrams: 150, kcal: 300, protein: 15, carbs: 30, fat: 7.5 })
    expect(rowToFood([2, 'X', 0, 50, 1, 1, 1, 0, 0, 0, '', 0]).servingLabel).toBe('100 g')
  })

  it('loads once, caches, and retries after a failure', async () => {
    const bad = vi.fn(async () => new Response('', { status: 503 }))
    await expect(loadFoodDb(bad as unknown as typeof fetch)).rejects.toThrow('503')
    const good = vi.fn(async () => new Response(JSON.stringify(raw)))
    const a = await loadFoodDb(good as unknown as typeof fetch)
    const b = await loadFoodDb(good as unknown as typeof fetch)
    expect(a).toBe(b)
    expect(good).toHaveBeenCalledTimes(1)
    expect(good).toHaveBeenCalledWith(FOOD_DB_URL)
  })

  it('finds foods by their Chinese or Spanish name and shows that name', async () => {
    const row = db.rows.find((r) => r[1] === 'Kohlrabi, raw') as FoodDbRow
    const names = { [row[0]]: '球茎甘蓝（生）' }
    const zh = searchFoodDb(db, '甘蓝', 5, names)
    expect(zh[0]).toMatchObject({ id: `usda-${row[0]}`, name: '球茎甘蓝（生）' })
    expect(searchFoodDb(db, 'kohlrabi', 5, names)[0].name).toBe('球茎甘蓝（生）')
    const fetchNames = vi.fn(async () => new Response(JSON.stringify(names)))
    expect(await loadFoodNames('zh', fetchNames as unknown as typeof fetch)).toEqual(names)
    expect(await loadFoodNames('en', fetchNames as unknown as typeof fetch)).toEqual({})
    expect(fetchNames).toHaveBeenCalledTimes(1)
    expect(await loadFoodNames('es', (async () => { throw new TypeError('offline') }) as unknown as typeof fetch)).toEqual({})
  })

  it('has Chinese and Spanish strings for the new search section', () => {
    for (const text of ['More foods', 'Searching more foods\u2026', 'More foods are unavailable offline.']) {
      expect(translate('zh', text)).not.toBe(text)
      expect(translate('es', text)).not.toBe(text)
    }
  })
})

function setup() {
  const base = createInitialState()
  const initial: AppState = { ...base, preferences: { ...base.preferences, language: 'en' }, profile: { ...base.profile, onboardingComplete: true } }
  const latest = { current: initial }
  function Harness() {
    const [state, setState] = useState(initial)
    const store = useMemo<Store>(() => ({
      state,
      update: (fn) => setState((prev) => { const next = fn(prev); latest.current = next; return next }),
      replace: (next) => { latest.current = next; setState(next) },
      toast: '',
      notify: () => undefined,
      signIn: async () => undefined,
      signOut: async () => undefined,
      deleteAccount: async () => undefined,
      syncStatus: 'local',
      syncNow: async () => undefined,
      ai: { enabled: false, vision: false },
      isPro: false,
      showUpgrade: () => undefined,
      refreshAccount: async () => undefined,
      adoptSession: () => undefined,
    }), [state])
    const Screen = NutritionRef.current
    if (!Screen) throw new Error('Nutrition not loaded')
    return <StoreContext.Provider value={store}><MemoryRouter initialEntries={['/nutrition']}><Screen /></MemoryRouter></StoreContext.Provider>
  }
  render(<Harness />)
  return { latest }
}

describe('AddFood search with the USDA database', () => {
  it('shows More foods past the built-in library and logs a picked food', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(raw)))
    vi.stubGlobal('fetch', fetchMock)
    const { latest } = setup()
    const card = (await screen.findByRole('heading', { name: 'Breakfast' })).closest('section') as HTMLElement
    fireEvent.click(within(card).getByRole('button', { name: 'Add' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Search foods'), { target: { value: 'kohlrabi' } })
    expect(await within(dialog).findByRole('heading', { name: /More foods/ })).toBeTruthy()
    const item = await within(dialog).findByRole('button', { name: /^Kohlrabi, raw/ })
    expect(within(dialog).queryByText('No match. Try Describe for an AI estimate, or Manual.')).toBeNull()
    fireEvent.click(item)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(latest.current.foodLog.some((f) => f.name.startsWith('Kohlrabi, raw') && f.meal === 'breakfast' && f.kcal > 0)).toBe(true))
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('says so when the database cannot load', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))
    setup()
    const card = (await screen.findByRole('heading', { name: 'Breakfast' })).closest('section') as HTMLElement
    fireEvent.click(within(card).getByRole('button', { name: 'Add' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Search foods'), { target: { value: 'kohlrabi' } })
    expect(await within(dialog).findByText('More foods are unavailable offline.')).toBeTruthy()
  })
})
