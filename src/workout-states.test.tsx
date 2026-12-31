// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import WorkoutSession from './pages/WorkoutSession'
import WorkoutSummary from './pages/WorkoutSummary'
import Train from './pages/Train'
import { StoreProvider } from './store'
import { StoreContext, type Store } from './storeContext'
import { createInitialState } from './data'
import { STORAGE_KEY } from './lib/storage'
import type { AppState, Workout } from './types'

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

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const WORKOUT_ID = 'w-test'

function seedWorkout(options?: { workouts?: Workout[]; mutate?: (state: AppState) => void }) {
  const state = createInitialState()
  state.profile = { ...state.profile, name: 'Sam', onboardingComplete: true }
  state.preferences = { ...state.preferences, language: 'en' }
  const baseExercise = state.workouts[0].exercises[0]
  const workout: Workout = {
    id: WORKOUT_ID,
    title: 'Push day',
    day: 'Monday',
    duration: 30,
    calories: 200,
    difficulty: 'Beginner',
    description: 'Chest and arms',
    kind: 'strength',
    exercises: [{ ...baseExercise, id: baseExercise.id, name: baseExercise.name, sets: 2, reps: '8-12', restSeconds: 60, weighted: true }],
  }
  state.workouts = options?.workouts ?? [workout]
  state.logs = []
  state.activeSession = undefined
  options?.mutate?.(state)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  return { state, workout }
}

function renderApp(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <StoreProvider>
        <Routes>
          <Route path="/train" element={<Train />} />
          <Route path="/train/:id" element={<WorkoutSession />} />
          <Route path="/summary/:logId" element={<WorkoutSummary />} />
        </Routes>
      </StoreProvider>
    </MemoryRouter>,
  )
}

function renderWithStore(state: AppState) {
  const store: Store = {
    state,
    update: (fn) => { store.state = fn(store.state) },
    replace: (next) => { store.state = next },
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
  }
  return render(
    <StoreContext.Provider value={store}>
      <MemoryRouter initialEntries={['/train/missing-workout']}>
        <Routes>
          <Route path="/train" element={<Train />} />
          <Route path="/train/:id" element={<WorkoutSession />} />
        </Routes>
      </MemoryRouter>
    </StoreContext.Provider>,
  )
}

describe('workout session states (FIT-INV-WORKOUT)', () => {
  it('starts a planned workout, logs a set with a rest timer, and finishes into the summary', () => {
    const { workout } = seedWorkout()
    const exercise = workout.exercises[0]
    renderApp(`/train/${WORKOUT_ID}`)

    expect(screen.getByRole('button', { name: exercise.name })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Start workout' }))
    expect(screen.getByText('0/2')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Set 1 weight'), { target: { value: '40' } })
    fireEvent.change(screen.getByLabelText('Set 1 reps'), { target: { value: '10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Mark set 1 done' }))

    expect(screen.getByText('1/2')).toBeInTheDocument()
    expect(screen.getByRole('timer')).toHaveTextContent('Rest')
    expect(screen.getByRole('button', { name: 'Mark set 1 not done' })).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByRole('button', { name: 'Finish and save' }))

    expect(screen.getByText('Workout complete')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Push day' })).toBeInTheDocument()
    expect(screen.getByText('minute')).toBeInTheDocument()
    expect(screen.getByText('sets')).toBeInTheDocument()
    expect(screen.getByText('400 kg')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Share workout' })).toBeInTheDocument()

    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as AppState
    expect(saved.activeSession).toBeUndefined()
    expect(saved.logs).toHaveLength(1)
    expect(saved.logs[0]).toMatchObject({ workoutId: WORKOUT_ID, title: 'Push day', duration: 1 })
    expect(saved.logs[0].sets).toEqual([{ exerciseId: exercise.id, setIndex: 0, weightKg: 40, reps: 10, done: true }])
  })

  it('shows a clear empty/next-step state when no workout is planned', () => {
    const state = createInitialState()
    state.profile = { ...state.profile, name: 'Sam', onboardingComplete: true }
    state.preferences = { ...state.preferences, language: 'en' }
    state.workouts = []
    sessionStorage.clear()
    renderWithStore(state)
    expect(screen.getByRole('heading', { name: 'No plan yet' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Generate starter plan' })).toBeInTheDocument()
  })

  it('keeps progress when leaving mid-session and reopening after a rerender', () => {
    const { workout } = seedWorkout()
    const first = renderApp(`/train/${WORKOUT_ID}`)
    fireEvent.click(screen.getByRole('button', { name: 'Start workout' }))
    fireEvent.change(screen.getByLabelText('Set 1 weight'), { target: { value: '40' } })
    fireEvent.click(screen.getByRole('button', { name: 'Mark set 1 done' }))
    expect(screen.getByText('1/2')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: /Training plan/ }))
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Your week' })).toBeInTheDocument()
    first.unmount()

    renderApp(`/train/${WORKOUT_ID}`)
    expect(screen.getByText('1/2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mark set 1 not done' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Set 1 weight')).toHaveValue(40)
    expect(workout.exercises[0]).toBeDefined()
  })

  it('asks before discarding a session and keeps the logged sets when cancelled', () => {
    seedWorkout()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderApp(`/train/${WORKOUT_ID}`)
    fireEvent.click(screen.getByRole('button', { name: 'Start workout' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mark set 1 done' }))
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }))

    expect(confirm).toHaveBeenCalledWith('Discard this session? Logged sets will be lost.')
    expect(screen.getByText('1/2')).toBeInTheDocument()
  })
})
