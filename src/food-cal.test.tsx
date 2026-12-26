// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useMemo, useState, type ComponentType } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { StoreContext, type Store } from './storeContext'
import { createInitialState } from './data'
import { today } from './lib/dates'
import { translate } from './i18n'
import { foodCategory } from './components/nutrition/foodCategory'
import type { AppState, FoodEntry } from './types'

const NutritionRef: { current: ComponentType | null } = { current: null }

beforeAll(async () => {
  if (typeof window.matchMedia !== 'function') {
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    })) as typeof window.matchMedia
  }
  const mod = await import('./pages/Nutrition')
  NutritionRef.current = mod.default
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
})

type ToastAction = { label: string; run: () => void }

let seq = 0
function entry(patch: Partial<FoodEntry> & Pick<FoodEntry, 'name' | 'kcal'>): FoodEntry {
  const now = new Date().toISOString()
  return {
    id: `food-${++seq}`,
    date: today(),
    meal: 'breakfast',
    protein: 0,
    carbs: 0,
    fat: 0,
    source: 'library',
    createdAt: now,
    ...patch,
  }
}

function makeInitial(foodLog: FoodEntry[]): AppState {
  const base = createInitialState()
  return {
    ...base,
    foodLog,
    preferences: { ...base.preferences, language: 'en' },
    profile: { ...base.profile, onboardingComplete: true },
  }
}

function setup(foodLog: FoodEntry[] = []) {
  const initial = makeInitial(foodLog)
  const latest = { current: initial }
  const notifications: string[] = []
  const actions: ToastAction[] = []
  function Harness() {
    const [state, setState] = useState(initial)
    const store = useMemo<Store>(() => ({
      state,
      update: (fn, message) => {
        setState((prev) => {
          const next = fn(prev)
          latest.current = next
          return next
        })
        if (message) notifications.push(message)
      },
      replace: (next, message) => {
        latest.current = next
        setState(next)
        if (message) notifications.push(message)
      },
      toast: '',
      notify: (message, action) => {
        notifications.push(message)
        if (action) actions.push(action)
      },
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
    return (
      <StoreContext.Provider value={store}>
        <MemoryRouter initialEntries={['/nutrition']}>
          <Screen />
        </MemoryRouter>
      </StoreContext.Provider>
    )
  }
  render(<Harness />)
  return { latest, notifications, actions }
}

describe('food log r8', () => {
  it('renders the three macro rings and a photo-first Snap a meal button that opens the photo tab', async () => {
    setup()
    expect(await screen.findByRole('heading', { name: 'Calories remaining' })).toBeTruthy()
    const hero = document.querySelector<HTMLElement>('.fv-hero') as HTMLElement
    expect(hero).toBeTruthy()
    expect(within(hero).getByRole('img', { name: /^Protein: 0 of \d+ g/ })).toBeTruthy()
    expect(within(hero).getByRole('img', { name: /^Carbs: 0 of \d+ g/ })).toBeTruthy()
    expect(within(hero).getByRole('img', { name: /^Fat: 0 of \d+ g/ })).toBeTruthy()

    const snap = screen.getByRole('button', { name: /^Snap a meal/ })
    fireEvent.click(snap)
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Add food' })).toBeTruthy()
    expect(within(dialog).getByRole('radio', { name: 'Photo' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('button', { name: 'Search' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Quick add' })).toBeTruthy()
  })

  it('has an Add button on every meal card that opens AddFood preset to that meal', async () => {
    setup()
    expect(await screen.findByRole('heading', { name: 'Calories remaining' })).toBeTruthy()
    const meals: [string, string][] = [
      ['Breakfast', 'breakfast'],
      ['Lunch', 'lunch'],
      ['Dinner', 'dinner'],
      ['Snacks', 'snack'],
    ]
    for (const [label, key] of meals) {
      const card = screen.getByRole('heading', { name: label }).closest('section') as HTMLElement
      expect(card.querySelector('.fv-meal-icon svg')).toBeTruthy()
      fireEvent.click(within(card).getByRole('button', { name: 'Add' }))
      const dialog = await screen.findByRole('dialog')
      expect((within(dialog).getByLabelText('Meal') as HTMLSelectElement).value).toBe(key)
      fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    }
  })

  it('shows the empty-day ghost preview, removes it after one entry, and toasts Logged with Undo', async () => {
    const { latest, notifications, actions } = setup()
    expect(await screen.findByRole('heading', { name: 'Calories remaining' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'What a logged day looks like' })).toBeTruthy()
    expect(screen.getByText('Oats with berries')).toBeTruthy()

    const breakfast = screen.getByRole('heading', { name: 'Breakfast' }).closest('section') as HTMLElement
    fireEvent.click(within(breakfast).getByRole('button', { name: 'Add' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: /Banana/ }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(latest.current.foodLog).toHaveLength(1))
    expect(screen.queryByRole('heading', { name: 'What a logged day looks like' })).toBeNull()
    expect(notifications).toContain('Logged')
    const undo = actions.find((a) => a.label === 'Undo')
    expect(undo).toBeTruthy()
    undo!.run()
    await waitFor(() => expect(latest.current.foodLog).toHaveLength(0))
    expect(screen.getByRole('heading', { name: 'What a logged day looks like' })).toBeTruthy()
  })

  it('shows a meal macro bar, kcal total and a category glyph for logged foods', async () => {
    setup([entry({ meal: 'breakfast', name: 'Oats, dry', grams: 40, kcal: 152, protein: 5.3, carbs: 27, fat: 2.6 })])
    expect(await screen.findByRole('heading', { name: 'Calories remaining' })).toBeTruthy()
    const breakfast = screen.getByRole('heading', { name: 'Breakfast' }).closest('section') as HTMLElement
    expect(within(breakfast).getByText('152 kcal')).toBeTruthy()
    expect(within(breakfast).getByRole('img', { name: 'Macros: protein 5 g, carbs 27 g, fat 3 g' })).toBeTruthy()
    expect(breakfast.querySelector('.fv-food-glyph[data-category="grain"]')).toBeTruthy()
    expect(foodCategory('Banana')).toBe('fruit')
    expect(foodCategory('Cheddar cheese')).toBe('dairy')
    expect(foodCategory('Cola')).toBe('drink')
    expect(foodCategory('Dark chocolate 70%')).toBe('sweet')
    expect(foodCategory('Chicken breast, cooked')).toBe('protein')
    expect(foodCategory('Broccoli, cooked')).toBe('veg')
    expect(foodCategory('Mystery stew')).toBe('fallback')
  })

  it('has Chinese strings for every new food log control and message', () => {
    expect(translate('zh', 'Snap a meal')).toBe('拍照记饮食')
    expect(translate('zh', 'Logged')).toBe('已记录')
    expect(translate('zh', 'What a logged day looks like')).toBe('一天的记录示例')
    expect(translate('zh', 'Photo, barcode or search')).toBe('拍照、扫码或搜索')
    expect(translate('zh', 'Tap + Add to log your first item.')).toBe('点“+ 添加”记录第一样食物。')
    expect(translate('zh', 'Macros: protein {p} g, carbs {c} g, fat {f} g', { p: 5, c: 27, f: 3 })).toBe('宏量营养素：蛋白质 5 克，碳水 27 克，脂肪 3 克')
  })
})
