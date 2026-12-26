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
import Train from './pages/Train'
import Progress from './pages/Progress'
import { StoreProvider } from './store'
import { createInitialState } from './data'
import { STORAGE_KEY } from './lib/storage'
import { addDays, today } from './lib/dates'
import { WEEKDAYS } from './lib/training'
import type { AppState } from './types'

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

function seed(arg?: ((state: AppState) => void) | { language?: 'en' | 'zh'; mutate?: (state: AppState) => void }) {
  const options = typeof arg === 'function' ? { mutate: arg } : arg
  const state = createInitialState()
  state.profile = { ...state.profile, name: 'Sam', onboardingComplete: true, targetWeightKg: 68, weightKg: 70.5 }
  state.preferences = { ...state.preferences, language: options?.language ?? 'en' }
  options?.mutate?.(state)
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

function renderTrain() {
  return render(
    <MemoryRouter initialEntries={['/train']}>
      <StoreProvider>
        <Train />
      </StoreProvider>
    </MemoryRouter>,
  )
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

function recoverySection() {
  const heading = screen.getByRole('heading', { name: 'Muscle freshness' })
  const section = heading.closest('section')
  if (!section) throw new Error('Muscle freshness section not found')
  return section
}

describe('Train mobile order and muscle freshness (FIT-UX-09)', () => {
  it('renders the session card first, then the week strip, then muscle freshness', () => {
    const todayName = WEEKDAYS[new Date().getDay()]
    seed((state) => {
      state.workouts = [{ ...state.workouts[0], day: todayName }]
    })
    renderTrain()

    const session = document.querySelector('.dt-session-card')
    const strip = screen.getByRole('group', { name: 'Weekly plan' })
    const recovery = recoverySection()
    expect(session).not.toBeNull()
    if (!session) return

    expect(within(session as HTMLElement).getByRole('link', { name: /Start workout/i })).toBeInTheDocument()
    expect(within(session as HTMLElement).getByText(/\d+ min/)).toBeInTheDocument()
    expect(within(session as HTMLElement).getByText(/\d+ exercises/)).toBeInTheDocument()

    // compareDocumentPosition follows the DOM order used by mobile at 390px.
    expect(session.compareDocumentPosition(strip) & 4).toBe(4)
    expect(strip.compareDocumentPosition(recovery) & 4).toBe(4)
  })

  it('shows a compact empty muscle freshness card with a start action for a new user', () => {
    seed()
    renderTrain()

    const recovery = recoverySection()
    expect(recovery).toHaveClass('dt-recovery--empty')
    expect(within(recovery).getByText('Log your first workout to see muscle recovery')).toBeInTheDocument()
    expect(screen.queryByText('No data')).not.toBeInTheDocument()
    expect(within(recovery).getByRole('img', { name: /^Muscle freshness map:/ })).toBeInTheDocument()
    const start = within(recovery).getByRole('link', { name: /Start workout/i })
    expect(start).toHaveAttribute('href', expect.stringMatching(/^\/train\//))
  })

  it('keeps the detailed freshness view once a workout has logged sets', () => {
    seed((state) => {
      const workout = state.workouts[0]
      const exercise = workout.exercises[0]
      const when = new Date().toISOString()
      state.logs = [{
        id: 'log-1',
        workoutId: workout.id,
        title: workout.title,
        startedAt: when,
        completedAt: when,
        duration: workout.duration,
        calories: 180,
        completedExerciseIds: [exercise.id],
        sets: [{ exerciseId: exercise.id, setIndex: 0, weightKg: 40, reps: 10, done: true }],
      }]
    })
    renderTrain()

    const recovery = recoverySection()
    expect(recovery).not.toHaveClass('dt-recovery--empty')
    expect(within(recovery).getByRole('list', { name: 'Freshness legend' })).toBeInTheDocument()
    expect(within(recovery).getAllByRole('listitem').length).toBeGreaterThan(4)
  })

  it('renders the new empty-state copy in Chinese', () => {
    seed({ language: 'zh' })
    renderTrain()
    expect(screen.getByText('记录你的第一次训练，即可查看肌肉恢复情况')).toBeInTheDocument()
  })
})

describe('Progress weight chart labels and legend (FIT-UX-09)', () => {
  it('pads the y domain, draws separate Goal and Projected labels and shows a legend under the chart', () => {
    seed((state) => seedWeightHistory(state))
    renderProgress()

    const chart = screen.getByTestId('weight-chart')
    const goalLabel = within(chart).getByTestId('goal-label')
    const projectionLabel = within(chart).getByTestId('projection-label')
    expect(goalLabel).toHaveTextContent(/^Goal \d/)
    expect(projectionLabel).toHaveTextContent('Projected')
    expect(goalLabel.textContent).not.toContain('Projected')
    expect(projectionLabel.textContent).not.toContain('Goal')

    const texts = Array.from(chart.querySelectorAll('text')).map((el) => el.textContent ?? '')
    expect(texts.some((txt) => txt.includes('Goal') && txt.includes('Projected'))).toBe(false)

    // Domain padding gives room for several nice y ticks.
    expect(chart.querySelectorAll('.pv-grid-line').length).toBeGreaterThanOrEqual(3)
    expect(chart.querySelector('.pv-projection-line')).not.toBeNull()

    const legend = screen.getByTestId('weight-legend')
    expect(within(legend).getByText('Actual')).toBeInTheDocument()
    expect(within(legend).getByText('Projected')).toBeInTheDocument()
    expect(within(legend).getByText('Goal')).toBeInTheDocument()
    const chartWrap = chart.parentElement
    expect(chartWrap).not.toBeNull()
    if (chartWrap) {
      expect(chartWrap.compareDocumentPosition(legend) & 4).toBe(4)
    }
  })

  it('labels a projected goal separately when the profile has no target weight', () => {
    seed((state) => {
      state.profile = { ...state.profile, targetWeightKg: undefined }
      state.weightHistory = [
        { id: 'w-a', date: addDays(today(), -20), weightKg: 72.5 },
        { id: 'w-b', date: addDays(today(), -8), weightKg: 72 },
        { id: 'w-c', date: addDays(today(), -1), weightKg: 71.4 },
      ]
    })
    renderProgress()

    const chart = screen.getByTestId('weight-chart')
    expect(within(chart).getByTestId('goal-label')).toHaveTextContent(/^Goal \d/)
    expect(within(chart).getByTestId('projection-label')).toHaveTextContent('Projected')
    expect(chart.querySelector('.pv-projection-line')).not.toBeNull()
  })

  it('keeps the range tabs keyboard reachable and working', () => {
    seed((state) => seedWeightHistory(state))
    renderProgress()

    const tab1M = screen.getByRole('tab', { name: '1M' })
    fireEvent.click(tab1M)
    expect(tab1M).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('weight-summary')).toHaveTextContent('4 weigh-ins')

    fireEvent.keyDown(tab1M, { key: 'ArrowRight' })
    const tab3M = screen.getByRole('tab', { name: '3M' })
    expect(tab3M).toHaveAttribute('aria-selected', 'true')
    expect(tab3M).toHaveFocus()
    expect(screen.getByTestId('weight-summary')).toHaveTextContent('5 weigh-ins')
  })

  it('renders the chart legend in Chinese', () => {
    seed((state) => {
      state.preferences = { ...state.preferences, language: 'zh' }
      seedWeightHistory(state)
    })
    renderProgress()
    const legend = screen.getByTestId('weight-legend')
    expect(within(legend).getByText('实际')).toBeInTheDocument()
    expect(within(legend).getByText('预测')).toBeInTheDocument()
    expect(within(legend).getByText('目标')).toBeInTheDocument()
  })
})
