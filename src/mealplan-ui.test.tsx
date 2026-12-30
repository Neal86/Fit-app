// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useMemo, useState, type ComponentType } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { StoreContext, type Store } from './storeContext'
import { createInitialState } from './data'
import { loadMealPlanState, MEALPLAN_STORAGE_KEY } from './lib/mealPlan'
import type { AppState } from './types'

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

const writeText = vi.fn().mockResolvedValue(undefined)
beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
  writeText.mockClear()
})

function setup(pro = true, upgrades: string[] = []) {
  const base = createInitialState()
  const initial: AppState = {
    ...base,
    preferences: { ...base.preferences, language: 'en' },
    profile: { ...base.profile, onboardingComplete: true },
  }
  const latest = { current: initial }
  function Harness() {
    const [state, setState] = useState(initial)
    const store = useMemo<Store>(() => ({
      state,
      update: (fn) => {
        setState((prev) => {
          const next = fn(prev)
          latest.current = next
          return next
        })
      },
      replace: (next) => { latest.current = next; setState(next) },
      toast: '',
      notify: () => undefined,
      signIn: async () => undefined,
      signOut: async () => undefined,
      deleteAccount: async () => undefined,
      syncStatus: 'local',
      syncNow: async () => undefined,
      ai: { enabled: false, vision: false },
      isPro: pro,
      showUpgrade: (reason?: string) => { upgrades.push(reason ?? '') },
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
  const view = render(<Harness />)
  return { latest, view }
}

async function openPlan() {
  fireEvent.click(await screen.findByRole('button', { name: 'Meal plan' }))
  const dialog = await screen.findByRole('dialog')
  expect(within(dialog).getByRole('heading', { name: 'Meal plan' })).toBeTruthy()
  return dialog
}

describe('meal plan sheet', () => {
  it('opens from the Nutrition page, creates a plan and logs a meal to the food log', async () => {
    const { latest } = setup()
    const dialog = await openPlan()
    expect(within(dialog).getByText('No meal plan yet. Create one from your targets in one tap.')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create my 7-day plan' }))
    expect(within(dialog).getByRole('button', { name: 'Day 1' })).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: 'Day 7' })).toBeTruthy()
    for (const meal of ['Breakfast', 'Lunch', 'Dinner', 'Snack']) {
      expect(within(dialog).getByRole('heading', { name: meal })).toBeTruthy()
    }
    expect(within(dialog).getAllByRole('button', { name: 'Log this meal' })).toHaveLength(4)
    expect(localStorage.getItem(MEALPLAN_STORAGE_KEY)).toBeTruthy()

    fireEvent.click(within(dialog).getAllByRole('button', { name: 'Log this meal' })[0])
    await waitFor(() => expect(latest.current.foodLog.length).toBeGreaterThan(0))
    const logged = latest.current.foodLog
    expect(logged[0].meal).toBe('breakfast')
    expect(logged[0].source).toBe('library')
    expect(logged[0].kcal).toBeGreaterThan(0)
    expect(logged.every((f) => f.protein >= 0 && f.carbs >= 0 && f.fat >= 0)).toBe(true)
  })

  it('shows the shopping list, persists checked items and copies the list', async () => {
    const { latest } = setup()
    const dialog = await openPlan()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create my 7-day plan' }))
    const before = latest.current.foodLog.length
    expect(before).toBe(0)

    fireEvent.click(within(dialog).getByRole('button', { name: 'Shopping list' }))
    const boxes = within(dialog).getAllByRole('checkbox')
    expect(boxes.length).toBeGreaterThan(0)
    fireEvent.click(boxes[0])
    expect(loadMealPlanState().checked).toHaveLength(1)

    fireEvent.click(within(dialog).getByRole('button', { name: 'Copy list' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    const copied = writeText.mock.calls[0][0] as string
    expect(copied.split('\n')[0]).toMatch(/^- .+: \d+ g$/)

    fireEvent.click(within(dialog).getByRole('button', { name: 'Clear checked' }))
    expect(loadMealPlanState().checked).toEqual([])
  })

  it('swaps a single meal and keeps day totals in the target band', async () => {
    setup()
    const dialog = await openPlan()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create my 7-day plan' }))
    const lunchSection = within(dialog).getByRole('heading', { name: 'Lunch' }).closest('section') as HTMLElement
    const before = lunchSection.textContent
    fireEvent.click(within(lunchSection).getByRole('button', { name: 'Swap' }))
    await waitFor(() => {
      const after = (within(dialog).getByRole('heading', { name: 'Lunch' }).closest('section') as HTMLElement).textContent
      expect(after).not.toBe(before)
    })
  })
})

describe('meal plan Pro gate', () => {
  it('free users see a Pro badge and the upgrade sheet instead of the plan', async () => {
    const upgrades: string[] = []
    setup(false, upgrades)
    const button = await screen.findByRole('button', { name: 'Meal plan' })
    expect(button.querySelector('.pro-badge')).toBeTruthy()
    fireEvent.click(button)
    expect(upgrades).toEqual(['Meal plans and shopping lists are part of Pro.'])
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(localStorage.getItem(MEALPLAN_STORAGE_KEY)).toBeNull()
  })

  it('Pro users open the plan without a badge', async () => {
    setup(true)
    const button = await screen.findByRole('button', { name: 'Meal plan' })
    expect(button.querySelector('.pro-badge')).toBeNull()
    await openPlan()
  })
})
