// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
})

import { MemoryRouter } from 'react-router-dom'
import Progress from './pages/Progress'
import { StoreProvider } from './store'
import { createInitialState } from './data'
import { STORAGE_KEY } from './lib/storage'
import { addDays, parseLocal, today } from './lib/dates'
import { ChartSkeleton } from './components/progress/ChartSkeleton'
import { EXERCISES } from './lib/training'
import type { AppState, FoodEntry, SetEntry, WorkoutLog } from './types'

const originalFetch = globalThis.fetch

beforeAll(() => {
  globalThis.fetch = vi.fn((input: unknown) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : String((input as { url?: string }).url ?? '')
    const body = url.includes('/api/ai/status') ? { enabled: false, vision: false } : {}
    return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(JSON.stringify(body)) }) as unknown as typeof fetch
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

function seed(mutate?: (state: AppState) => void) {
  const state = createInitialState()
  state.profile = { ...state.profile, name: 'Sam', onboardingComplete: true, targetWeightKg: 68, weightKg: 70.5 }
  state.preferences = { ...state.preferences, language: 'en' }
  mutate?.(state)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  return state
}

function seedWeightHistory(state: AppState) {
  state.weightHistory = [
    { id: 'w-old', date: addDays(today(), -50), weightKg: 73.5 },
    { id: 'w-25', date: addDays(today(), -25), weightKg: 72.8 },
    { id: 'w-12', date: addDays(today(), -12), weightKg: 72 },
    { id: 'w-4', date: addDays(today(), -4), weightKg: 71.2 },
    { id: 'w-1', date: addDays(today(), -1), weightKg: 70.5 },
  ]
}

function renderProgress() {
  return render(
    <MemoryRouter initialEntries={['/progress']}>
      <StoreProvider>
        <Progress />
      </StoreProvider>
    </MemoryRouter>,
  )
}

describe('Progress page visual refresh', () => {
  it('renders the weight chart with data and keeps existing progress features reachable', () => {
    seed(seedWeightHistory)
    renderProgress()

    const chart = screen.getByRole('img', { name: 'Weight trend chart' })
    expect(chart).toBeInTheDocument()
    expect(chart).toHaveAttribute('data-testid', 'weight-chart')
    expect(screen.getByTestId('weight-summary')).toHaveTextContent('5 weigh-ins')
    expect(screen.queryByTestId('example-projection')).not.toBeInTheDocument()
    expect(chart.querySelector('.pv-line')).not.toBeNull()
    expect(chart.querySelectorAll('circle.pv-dot')).toHaveLength(5)

    expect(screen.getByText('Goals & share cards')).toBeInTheDocument()
    expect(screen.getByText('Body measurements')).toBeInTheDocument()
    expect(screen.getByText('Private photo comparison')).toBeInTheDocument()
    expect(screen.getByText('Muscle activity')).toBeInTheDocument()
    expect(screen.getByText('Workout history')).toBeInTheDocument()
    const stats = screen.getByTestId('weight-stats')
    expect(within(stats).getByText('Start')).toBeInTheDocument()
    expect(within(stats).getByText('Current')).toBeInTheDocument()
    expect(within(stats).getByText('Goal')).toBeInTheDocument()
    expect(within(stats).getByText('Change since start')).toBeInTheDocument()
  })

  it('shows a labelled example projection and a log CTA when there are fewer than 2 weigh-ins', () => {
    seed((state) => {
      state.weightHistory = [{ id: 'w-1', date: addDays(today(), -2), weightKg: 72 }]
    })
    renderProgress()

    expect(screen.getByText('Example projection')).toBeInTheDocument()
    expect(screen.getByTestId('example-projection')).toBeInTheDocument()
    expect(screen.getByTestId('weight-summary')).toHaveTextContent(/Example projection/)

    const cta = screen.getByRole('button', { name: /Log today's weight/i })
    expect(cta).toBeInTheDocument()
    fireEvent.click(cta)

    const input = screen.getByLabelText(/Weight \(kg\)/)
    fireEvent.change(input, { target: { value: '71.4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    return waitFor(() => {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as AppState
      expect(saved.weightHistory.some((w) => w.date === today() && w.weightKg === 71.4)).toBe(true)
      expect(screen.queryByTestId('example-projection')).not.toBeInTheDocument()
      expect(screen.getByTestId('weight-summary')).toHaveTextContent('2 weigh-ins')
    })
  })

  it('shows the example projection with no weigh-ins at all', () => {
    seed()
    renderProgress()

    expect(screen.getByText('Example projection')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Log today's weight/i })).toBeInTheDocument()
    expect(screen.getByTestId('example-projection')).toBeInTheDocument()
  })

  it('switches ranges with the keyboard-accessible tablist', () => {
    seed(seedWeightHistory)
    renderProgress()

    const tab3M = screen.getByRole('tab', { name: '3M' })
    expect(tab3M).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('weight-summary')).toHaveTextContent('5 weigh-ins')

    const tab1M = screen.getByRole('tab', { name: '1M' })
    fireEvent.click(tab1M)
    expect(tab1M).toHaveAttribute('aria-selected', 'true')
    expect(tab3M).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByTestId('weight-summary')).toHaveTextContent('4 weigh-ins')

    fireEvent.click(screen.getByRole('tab', { name: '1W' }))
    expect(screen.getByTestId('weight-summary')).toHaveTextContent('2 weigh-ins')

    fireEvent.keyDown(screen.getByRole('tab', { name: '1W' }), { key: 'ArrowRight' })
    expect(screen.getByRole('tab', { name: '1M' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: '1M' })).toHaveFocus()

    fireEvent.click(screen.getByRole('tab', { name: 'All' }))
    expect(screen.getByTestId('weight-summary')).toHaveTextContent('5 weigh-ins')
  })

  it('shows a small empty state in each secondary card for a new user', () => {
    seed()
    renderProgress()

    expect(screen.getByTestId('weekly-workouts')).toHaveTextContent('No workouts yet')
    expect(screen.getByTestId('calorie-adherence')).toHaveTextContent('No meals logged this week')
    expect(screen.getByTestId('streak-card')).toHaveTextContent('No streak yet')
    expect(screen.getByTestId('personal-records')).toHaveTextContent('No records yet')
  })

  it('derives weekly sessions, calorie dots, streak and the top 3 personal records from store data', () => {
    seed((state) => {
      const date = today()
      const workout = state.workouts[0]
      const exerciseIds = EXERCISES.slice(0, 4).map((e) => e.id)
      const sets: SetEntry[] = exerciseIds.map((exerciseId, i) => ({
        exerciseId,
        setIndex: 0,
        weightKg: 60 + i * 10,
        reps: 8 - i,
        done: true,
      }))
      const log = (id: string): WorkoutLog => ({
        id,
        workoutId: workout.id,
        title: workout.title,
        startedAt: parseLocal(date).toISOString(),
        completedAt: parseLocal(date).toISOString(),
        duration: 40,
        calories: 280,
        completedExerciseIds: exerciseIds,
        sets,
      })
      state.logs = [log('l1'), log('l2')]
      const food: FoodEntry = {
        id: 'f1',
        date,
        meal: 'lunch',
        name: 'Chicken bowl',
        kcal: 650,
        protein: 45,
        carbs: 60,
        fat: 20,
        createdAt: new Date().toISOString(),
      }
      state.foodLog = [food]
    })
    renderProgress()

    const weekly = screen.getByTestId('weekly-workouts')
    expect(weekly).toHaveTextContent('2 sessions this week')
    expect(within(weekly).getByRole('img', { name: /Workouts per week, last 8 weeks/ })).toBeInTheDocument()
    expect(within(weekly).getAllByText('2').length).toBeGreaterThan(0)

    const adherence = screen.getByTestId('calorie-adherence')
    expect(within(adherence).getByRole('group', { name: 'Days on target this week' })).toBeInTheDocument()
    const dotLabels = within(adherence).getAllByRole('img').map((el) => el.getAttribute('aria-label') ?? '')
    expect(dotLabels.some((label) => /On target|Off target/.test(label))).toBe(true)

    expect(screen.getByTestId('streak-card')).toHaveTextContent('Day streak')

    const records = screen.getByTestId('personal-records')
    expect(within(records).getAllByRole('listitem')).toHaveLength(3)
  })

  it('renders a loading skeleton for the chart', () => {
    render(<ChartSkeleton label="Loading chart" />)
    const status = screen.getByRole('status', { name: 'Loading chart' })
    expect(status).toHaveAttribute('aria-busy', 'true')
  })
})
