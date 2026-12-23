// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useMemo, useState, type ComponentType } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { StoreContext, type Store } from './storeContext'
import { createInitialState } from './data'
import { addDays, today } from './lib/dates'
import { dayTargets } from './lib/coach'
import { translate } from './i18n'
import type { AppState, FoodEntry, WorkoutLog } from './types'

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

function workoutLog(calories: number): WorkoutLog {
  const now = new Date().toISOString()
  return {
    id: `log-${++seq}`,
    workoutId: 'w1',
    title: 'Full body',
    startedAt: now,
    completedAt: now,
    duration: 30,
    calories,
    completedExerciseIds: [],
  }
}

function makeInitial({ foodLog = [] as FoodEntry[], logs = [] as WorkoutLog[] } = {}): AppState {
  const base = createInitialState()
  return {
    ...base,
    foodLog,
    logs,
    preferences: { ...base.preferences, language: 'en' },
    profile: { ...base.profile, onboardingComplete: true },
  }
}

function setup(options: { foodLog?: FoodEntry[]; logs?: WorkoutLog[] } = {}) {
  const initial = makeInitial(options)
  const latest = { current: initial }
  const notifications: string[] = []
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
      notify: (message) => { notifications.push(message) },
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
    }), [state, latest, notifications])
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
  const view = render(<Harness />)
  return { latest, view, notifications }
}

describe('food log visuals', () => {
  it('shows calories remaining, burned energy, and macro labels in the hero', async () => {
    const { latest } = setup({
      foodLog: [entry({ name: 'Oats, dry', grams: 40, kcal: 300, protein: 20, carbs: 40, fat: 8 })],
      logs: [workoutLog(250)],
    })
    const targets = dayTargets(latest.current, today())
    expect(await screen.findByRole('heading', { name: 'Calories remaining' })).toBeTruthy()
    const hero = document.querySelector<HTMLElement>('.fv-hero')
    expect(hero).toBeTruthy()
    const scope = within(hero as HTMLElement)
    const remaining = targets.kcal - 300
    expect(scope.getByText(remaining.toLocaleString())).toBeTruthy()
    expect(scope.getByRole('img', { name: `300 of ${targets.kcal} calories eaten, ${remaining} remaining` })).toBeTruthy()
    expect(scope.getByRole('img', { name: new RegExp(`^Protein: 20 of ${targets.protein} g`) })).toBeTruthy()
    for (const label of ['Protein', 'Carbs', 'Fat']) expect(scope.getByText(label)).toBeTruthy()
    expect(scope.getByText(`20 / ${targets.protein} g`)).toBeTruthy()
    expect(hero?.textContent).toContain('Burned')
    expect(hero?.textContent).toContain('250')
  })

  it('empty day shows friendly copy with rings at zero', async () => {
    const { latest } = setup()
    expect(await screen.findByRole('heading', { name: 'Calories remaining' })).toBeTruthy()
    expect(screen.getByText('Nothing logged yet. Add your first meal and your day starts to take shape.')).toBeTruthy()
    expect(screen.getByText('Nothing logged for Breakfast yet.')).toBeTruthy()
    const hero = document.querySelector<HTMLElement>('.fv-hero') as HTMLElement
    const targets = dayTargets(latest.current, today())
    expect(within(hero).getByRole('img', { name: `0 of ${targets.kcal} calories eaten, ${targets.kcal} remaining` })).toBeTruthy()
    expect(within(hero).getAllByText('0%')).toHaveLength(3)
  })

  it('meal + Add opens the add-food flow preselected to that meal and logs a food', async () => {
    const { latest } = setup()
    expect(await screen.findByRole('heading', { name: 'Calories remaining' })).toBeTruthy()
    const lunch = screen.getByRole('heading', { name: 'Lunch' }).closest('section') as HTMLElement
    fireEvent.click(within(lunch).getByRole('button', { name: 'Add' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Add food' })).toBeTruthy()
    expect((within(dialog).getByLabelText('Meal') as HTMLSelectElement).value).toBe('lunch')
    expect(within(dialog).getByLabelText('Search foods')).toBeTruthy()

    fireEvent.click(within(dialog).getByRole('button', { name: /Banana/ }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(latest.current.foodLog).toHaveLength(1))
    expect(latest.current.foodLog[0].meal).toBe('lunch')
    expect(latest.current.foodLog[0].name).toBe('Banana')
  })

  it('fast log quick add records a frequent food from the page in two taps', async () => {
    const yesterday = addDays(today(), -1)
    const { latest } = setup({
      foodLog: [entry({ date: yesterday, name: 'Banana', grams: 118, kcal: 105, protein: 1.3, carbs: 27, fat: 0.4 })],
    })
    expect(await screen.findByRole('heading', { name: 'Calories remaining' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Copy yesterday' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Quick add' }))
    const panel = document.getElementById('fv-quick-panel') as HTMLElement
    expect(panel).toBeTruthy()
    fireEvent.click(within(panel).getByRole('button', { name: /Banana/ }))
    await waitFor(() => expect(latest.current.foodLog.filter((f) => f.date === today())).toHaveLength(1))
    const added = latest.current.foodLog.find((f) => f.date === today())
    expect(added?.name).toBe('Banana')
    expect(added?.kcal).toBe(105)
  })

  it('add-food shows recent and frequent foods first with a portion stepper and macro preview', async () => {
    const { latest } = setup({
      foodLog: [entry({ name: 'Egg, whole', grams: 50, kcal: 72, protein: 6.3, carbs: 0.4, fat: 4.8 })],
    })
    expect(await screen.findByRole('heading', { name: 'Calories remaining' })).toBeTruthy()
    const breakfast = screen.getByRole('heading', { name: 'Breakfast' }).closest('section') as HTMLElement
    fireEvent.click(within(breakfast).getByRole('button', { name: 'Add' }))
    const dialog = await screen.findByRole('dialog')
    const recentHeading = within(dialog).getByRole('heading', { name: 'Recent' })
    const foodsHeading = within(dialog).getByRole('heading', { name: 'Foods' })
    expect(recentHeading.compareDocumentPosition(foodsHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const foodsList = foodsHeading.nextElementSibling as HTMLElement
    fireEvent.click(within(foodsList).getByRole('button', { name: /Egg, whole/ }))

    expect(within(dialog).getByRole('heading', { name: 'Egg, whole' })).toBeTruthy()
    const preview = dialog.querySelector<HTMLElement>('.fv-preview') as HTMLElement
    expect(preview).toBeTruthy()
    expect(preview.textContent).toContain('72')
    expect(preview.textContent).toContain('6.3 g')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Increase servings' }))
    expect(preview.textContent).toContain('90')
    expect(preview.textContent).toContain('7.9 g')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(latest.current.foodLog).toHaveLength(2))
    const added = latest.current.foodLog[1]
    expect(added.kcal).toBe(90)
    expect(added.protein).toBe(7.9)
    expect(added.name).toBe('Egg, whole ×1.25')
  })

  it('has Chinese strings for the new food log UI', () => {
    expect(translate('zh', 'Calories remaining')).toBe('剩余热量')
    expect(translate('zh', '{n} g left', { n: 12 })).toBe('还差 12 克')
  })
})
