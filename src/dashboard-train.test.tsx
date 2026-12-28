// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'

vi.hoisted(() => {
  if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
    const matchMedia = (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    })
    Object.defineProperty(window, 'matchMedia', { writable: true, configurable: true, value: matchMedia })
  }
  if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => undefined
  }
})

import { MemoryRouter } from 'react-router-dom'
import Dashboard from './pages/Dashboard'
import Train from './pages/Train'
import { TodayWorkoutCard } from './components/today/TodayWorkoutCard'
import { StoreProvider } from './store'
import { createInitialState } from './data'
import { STORAGE_KEY } from './lib/storage'
import { dayTargets } from './lib/coach'
import { today } from './lib/dates'
import type { AppState } from './types'

const originalFetch = globalThis.fetch

beforeAll(() => {
  globalThis.fetch = vi.fn((input: unknown) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : String((input as { url?: string }).url ?? '')
    const body = url.includes('/api/ai/status') ? { enabled: false, vision: false } : {}
    return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(JSON.stringify(body)) })
  }) as unknown as typeof fetch
})

afterAll(() => {
  globalThis.fetch = originalFetch
})

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

afterEach(() => cleanup())

function seed(options?: { language?: 'en' | 'zh'; mutate?: (state: AppState) => void }) {
  const state = createInitialState()
  state.profile = { ...state.profile, name: 'Sam', onboardingComplete: true }
  state.preferences = { ...state.preferences, language: options?.language ?? 'en' }
  const date = today()
  const now = new Date().toISOString()
  state.foodLog = [
    { id: 'f1', date, meal: 'breakfast', name: 'Oats', kcal: 420, protein: 22, carbs: 60, fat: 10, createdAt: now },
    { id: 'f2', date, meal: 'lunch', name: 'Chicken bowl', kcal: 820, protein: 58, carbs: 52, fat: 30, createdAt: now },
  ]
  options?.mutate?.(state)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  return state
}

function renderPage(page: 'today' | 'train') {
  return render(
    <MemoryRouter>
      <StoreProvider>{page === 'today' ? <Dashboard /> : <Train />}</StoreProvider>
    </MemoryRouter>,
  )
}

describe('Today dashboard (FIT-UX-06)', () => {
  it('renders calorie and macro rings with values and aria labels', () => {
    const state = seed()
    renderPage('today')
    const targets = dayTargets(state, today())
    const goal = Math.round(targets.kcal).toLocaleString('en-US')

    const kcalRing = screen.getByRole('img', { name: `1,240 of ${goal} calories eaten` })
    expect(kcalRing).toBeInTheDocument()
    expect(screen.getByRole('link', { name: `1,240 of ${goal} calories eaten` })).toHaveAttribute('href', '/nutrition')
    expect(kcalRing).toHaveTextContent(Math.abs(Math.round(targets.kcal - 1240)).toLocaleString('en-US'))

    const proteinRing = screen.getByRole('img', { name: `80 of ${Math.round(targets.protein)} grams of protein eaten` })
    expect(proteinRing).toBeInTheDocument()
    expect(proteinRing).toHaveTextContent(String(Math.max(0, Math.round(targets.protein - 80))))

    const carbsRing = screen.getByRole('img', { name: `112 of ${Math.round(targets.carbs)} grams of carbs eaten` })
    expect(carbsRing).toBeInTheDocument()
    expect(carbsRing).toHaveTextContent(String(Math.max(0, Math.round(targets.carbs - 112))))

    const fatRing = screen.getByRole('img', { name: `40 of ${Math.round(targets.fat)} grams of fat eaten` })
    expect(fatRing).toBeInTheDocument()
    expect(fatRing).toHaveTextContent(String(Math.max(0, Math.round(targets.fat - 40))))
  })

  it('shows the workout card with a Start workout action, target muscle chips and quick actions', () => {
    seed()
    renderPage('today')

    const start = screen.getByRole('link', { name: /Start workout/i })
    expect(start).toHaveAttribute('href', expect.stringMatching(/^\/train\//))
    expect(screen.getByRole('group', { name: 'Target muscles' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Log meal' })).toHaveAttribute('href', '/nutrition')
    expect(screen.getByRole('button', { name: 'Log weight' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ask coach' })).toHaveAttribute('href', '/coach')
  })

  it('teaches the empty state when there is no plan yet', () => {
    seed()
    render(
      <MemoryRouter>
        <StoreProvider>
          <TodayWorkoutCard label="No plan yet" isToday={false} />
        </StoreProvider>
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: 'No plan yet' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Build a plan' })).toHaveAttribute('href', '/train')
  })

  it('renders Chinese copy for new Today and Train strings', () => {
    const state = seed({ language: 'zh' })
    renderPage('today')
    const targets = dayTargets(state, today())
    const goal = Math.round(targets.kcal).toLocaleString('en-US')
    expect(screen.getByRole('img', { name: `已摄入 1,240 / ${goal} 千卡` })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /开始训练/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '记录一餐' })).toBeInTheDocument()
  })
})

describe('Train plan (FIT-UX-06)', () => {
  it('renders a week strip with 7 days marked planned, done or rest', () => {
    seed()
    renderPage('train')

    const strip = screen.getByRole('group', { name: 'Weekly plan' })
    const days = within(strip).getAllByRole('button')
    expect(days).toHaveLength(7)
    expect(days.filter((d) => d.className.includes('is-planned')).length).toBeGreaterThan(0)
    expect(days.filter((d) => d.className.includes('is-rest')).length).toBeGreaterThan(0)
  })

  it('renders the compact muscle freshness map and exercise rows with last-time weight', () => {
    const state = seed({
      mutate: (s) => {
        const workout = s.workouts[0]
        const exercise = workout.exercises[0]
        const when = new Date().toISOString()
        s.logs = [{
          id: 'log-1',
          workoutId: workout.id,
          title: workout.title,
          startedAt: when,
          completedAt: when,
          duration: workout.duration,
          calories: 180,
          completedExerciseIds: [exercise.id],
          sets: s.workouts.flatMap((w) => (w.exercises[0] ? [{ exerciseId: w.exercises[0].id, setIndex: 0, weightKg: 40, reps: 10, done: true }] : [])),
        }]
      },
    })
    renderPage('train')

    expect(screen.getByRole('img', { name: /^Muscle freshness map:/ })).toBeInTheDocument()

    const strip = screen.getByRole('group', { name: 'Weekly plan' })
    const planned = within(strip).getAllByRole('button').find((b) => b.className.includes('is-planned'))
    expect(planned).toBeDefined()
    if (planned) fireEvent.click(planned)

    const workout = state.workouts.find((w) => w.exercises.length > 0)
    expect(workout).toBeDefined()
    if (workout) {
      expect(screen.getByRole('link', { name: /Start workout|View summary/i })).toBeInTheDocument()
      expect(screen.getAllByRole('img', { name: /^Target muscles:|^Muscles: not mapped/ }).length).toBeGreaterThan(0)
      expect(screen.getAllByText(/^Last:/).length).toBeGreaterThan(0)
      expect(screen.getAllByRole('button', { name: /^Swap / }).length).toBeGreaterThan(0)
    }
  })

  it('keeps the edit action reachable from the selected session', () => {
    seed()
    renderPage('train')

    const strip = screen.getByRole('group', { name: 'Weekly plan' })
    const planned = within(strip).getAllByRole('button').find((b) => b.className.includes('is-planned'))
    expect(planned).toBeDefined()
    if (planned) fireEvent.click(planned)
    expect(screen.getByRole('button', { name: /Edit workout/i })).toBeInTheDocument()
  })
})
