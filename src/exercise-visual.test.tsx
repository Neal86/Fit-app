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
import { StoreProvider } from './store'
import { createInitialState } from './data'
import { STORAGE_KEY } from './lib/storage'
import { EXERCISE_INFO } from './lib/exerciseInfo'
import { WEEKDAYS } from './lib/training'
import { EXERCISE_FAMILIES, MUSCLE_GROUPS, exerciseFamily, exerciseVisual, muscleGroupFor } from './components/exercise/exerciseVisual'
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

function seed(options?: { language?: 'en' | 'zh'; mutate?: (state: AppState) => void }) {
  const state = createInitialState()
  state.profile = { ...state.profile, name: 'Sam', onboardingComplete: true }
  state.preferences = { ...state.preferences, language: options?.language ?? 'en' }
  options?.mutate?.(state)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  return state
}

function seedTodayWorkout(state: AppState) {
  const todayName = WEEKDAYS[new Date().getDay()]
  state.workouts = [{ ...state.workouts[0], day: todayName }]
  return state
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

describe('exercise visual mapping (FIT-UX-12)', () => {
  it('returns a specific family and tint group for every exercise in exerciseInfo', () => {
    const ids = Object.keys(EXERCISE_INFO)
    expect(ids.length).toBeGreaterThan(30)
    for (const id of ids) {
      const family = exerciseFamily(id)
      const group = muscleGroupFor(id)
      expect(EXERCISE_FAMILIES).toContain(family)
      expect(MUSCLE_GROUPS).toContain(group)
      expect(family).not.toBe('fallback')
      expect(exerciseVisual(id).family).toBe(family)
    }
  })

  it('maps known movements to their movement family by id and by name keywords', () => {
    expect(exerciseFamily('back-squat')).toBe('squat')
    expect(exerciseFamily('split-squat')).toBe('lunge')
    expect(exerciseFamily('rdl')).toBe('hinge')
    expect(exerciseFamily('bench')).toBe('push')
    expect(exerciseFamily('ohp')).toBe('overhead')
    expect(exerciseFamily('barbell-row')).toBe('pull')
    expect(exerciseFamily('pullup')).toBe('pullup')
    expect(exerciseFamily('db-curl')).toBe('curl')
    expect(exerciseFamily('bench-dip')).toBe('triceps')
    expect(exerciseFamily('plank')).toBe('core')
    expect(exerciseFamily('calf-raise')).toBe('calves')
    expect(exerciseFamily('bike-intervals')).toBe('cardio')
    expect(exerciseFamily('catcow')).toBe('mobility')
    expect(exerciseFamily('custom-move', 'Kettlebell Squat')).toBe('squat')
    expect(exerciseFamily('mystery-move')).toBe('fallback')
    expect(muscleGroupFor('bench')).toBe('chest')
    expect(muscleGroupFor('ohp')).toBe('shoulders')
    expect(muscleGroupFor('barbell-row')).toBe('back')
    expect(muscleGroupFor('db-curl')).toBe('arms')
    expect(muscleGroupFor('plank')).toBe('core')
    expect(muscleGroupFor('bike-intervals')).toBe('cardio')
  })
})

describe('Train exercise thumbnails and detail sheet (FIT-UX-12)', () => {
  it('renders a thumbnail for every exercise row in the selected session', () => {
    const state = seed({ mutate: seedTodayWorkout })
    renderTrain()

    const session = document.querySelector('.dt-session-card')
    expect(session).not.toBeNull()
    if (!session) return
    const rows = Array.from(session.querySelectorAll('.dt-exercise-row'))
    expect(rows).toHaveLength(state.workouts[0].exercises.length)
    for (const row of rows) {
      const thumb = row.querySelector('.ev-thumb')
      expect(thumb).not.toBeNull()
      expect(thumb?.getAttribute('role')).toBe('img')
      expect(thumb?.getAttribute('aria-label')).toBeTruthy()
      expect(thumb?.getAttribute('data-family')).toBeTruthy()
      expect(thumb?.querySelector('svg')).not.toBeNull()
    }
    // Existing target-muscle info stays available to assistive tech.
    expect(within(session as HTMLElement).getAllByRole('img', { name: /^Target muscles:|^Muscles: not mapped/ }).length).toBeGreaterThan(0)
    expect(within(session as HTMLElement).getAllByText(/×/).length).toBeGreaterThan(0)
  })

  it('renders thumbnails and primary muscle chips in the search/plan list', () => {
    seed({ mutate: seedTodayWorkout })
    renderTrain()

    fireEvent.change(screen.getByLabelText('Search workouts'), { target: { value: 'Full Body A' } })
    const card = document.querySelector('.workout-card')
    expect(card).not.toBeNull()
    if (!card) return
    const planRows = Array.from(card.querySelectorAll('.ev-plan-row'))
    expect(planRows.length).toBeGreaterThan(0)
    for (const row of planRows) {
      const thumb = row.querySelector('.ev-thumb')
      expect(thumb?.getAttribute('role')).toBe('img')
      expect(thumb?.getAttribute('aria-label')).toBeTruthy()
    }
    expect(card.querySelectorAll('.ev-plan-row .ev-muscle-chip').length).toBeGreaterThan(0)
    expect(within(card as HTMLElement).getAllByText(/×/).length).toBeGreaterThan(0)
  })

  it('opens the exercise detail sheet with a large thumbnail, target muscles and numbered cues', () => {
    const state = seed({ mutate: seedTodayWorkout })
    renderTrain()

    const session = document.querySelector('.dt-session-card') as HTMLElement
    const firstExercise = state.workouts[0].exercises[0]
    const nameButton = session.querySelector<HTMLButtonElement>('.dt-exercise-row .dt-exercise-name')
    expect(nameButton).not.toBeNull()
    if (nameButton) fireEvent.click(nameButton)

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: firstExercise.name })).toBeInTheDocument()
    const largeThumb = dialog.querySelector('.ev-thumb--lg')
    expect(largeThumb).not.toBeNull()
    expect(largeThumb?.getAttribute('aria-label')).toBe(firstExercise.name)
    expect(within(dialog).getByText('Form cues')).toBeInTheDocument()
    expect(within(dialog).getByText('Target muscles')).toBeInTheDocument()
    expect(within(dialog).getByRole('img', { name: /^Target muscles:/ })).toBeInTheDocument()
    const cues = dialog.querySelectorAll('.ev-cues li')
    expect(cues.length).toBeGreaterThanOrEqual(3)
    expect(cues.length).toBeLessThanOrEqual(4)
    expect(within(dialog).getByText('Sets')).toBeInTheDocument()
    expect(within(dialog).getByText('Reps')).toBeInTheDocument()
    expect(within(dialog).getByText('Rest')).toBeInTheDocument()
    expect(within(dialog).getByText('Key cue')).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders the detail sheet in Chinese', () => {
    const state = seed({ language: 'zh', mutate: seedTodayWorkout })
    renderTrain()

    const session = document.querySelector('.dt-session-card') as HTMLElement
    const firstExercise = state.workouts[0].exercises[0]
    const nameButton = session.querySelector<HTMLButtonElement>('.dt-exercise-row .dt-exercise-name')
    expect(nameButton).not.toBeNull()
    if (nameButton) fireEvent.click(nameButton)
    const dialog = screen.getByRole('dialog')
    const zhName = EXERCISE_INFO[firstExercise.id]?.zhName
    expect(zhName).toBeTruthy()
    if (zhName) expect(within(dialog).getByRole('heading', { name: zhName })).toBeInTheDocument()
    expect(within(dialog).getByText('动作要点')).toBeInTheDocument()
    expect(within(dialog).getByText('目标肌群')).toBeInTheDocument()
    expect(dialog.querySelectorAll('.ev-cues li').length).toBeGreaterThanOrEqual(3)
  })
})
