// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { useMemo, useState, type ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { StoreContext, type Store } from './storeContext'
import { createInitialState } from './data'
import { addDays, localDate, startOfWeek, today } from './lib/dates'
import { resetExerciseDbCache } from './lib/exerciseDb'
import { QuickAdd } from './components/QuickAdd'
import { SwapExerciseDialog } from './components/train/SwapExerciseDialog'
import { AddFood } from './components/AddFood'
import Review from './pages/Review'
import type { AppState, Exercise, FoodEntry, Profile, Workout, WorkoutLog } from './types'

afterEach(() => {
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  resetExerciseDbCache()
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
})

function renderApp(children: ReactNode, opts: {
  state?: Partial<AppState>
  profile?: Partial<Profile>
  prefs?: Partial<AppState['preferences']>
  store?: Partial<Store>
} = {}) {
  const base = createInitialState()
  const initial: AppState = {
    ...base,
    ...opts.state,
    profile: { ...base.profile, onboardingComplete: true, ...opts.profile },
    preferences: { ...base.preferences, language: 'en', ...opts.prefs },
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
      replace: (next) => {
        latest.current = next
        setState(next)
      },
      toast: '',
      notify: () => undefined,
      session: { token: 'test-token', email: 'sam@example.com' },
      signIn: async () => undefined,
      signOut: async () => undefined,
      deleteAccount: async () => undefined,
      syncStatus: 'local',
      syncNow: async () => undefined,
      ai: { enabled: true, vision: false },
      account: { verified: true, admin: false, mail: true },
      isPro: false,
      showUpgrade: () => undefined,
      refreshAccount: async () => undefined,
      adoptSession: () => undefined,
      ...opts.store,
    }), [state])
    return (
      <StoreContext.Provider value={store}>
        <MemoryRouter>{children}</MemoryRouter>
      </StoreContext.Provider>
    )
  }
  render(<Harness />)
  return { latest }
}

describe('QuickAdd', () => {
  it('cannot save an empty or out-of-range weight, and logs a valid weight for today', () => {
    const onClose = vi.fn()
    const { latest } = renderApp(<QuickAdd onClose={onClose} />)

    const save = screen.getByRole('button', { name: 'Save' })
    expect(save).toBeDisabled()
    fireEvent.click(save)
    expect(onClose).not.toHaveBeenCalled()
    expect(latest.current.weightHistory).toHaveLength(0)

    const input = screen.getByLabelText('Weight')
    fireEvent.change(input, { target: { value: '5' } })
    expect(save).toBeEnabled()
    fireEvent.click(save)
    expect(onClose).not.toHaveBeenCalled()
    expect(latest.current.weightHistory).toHaveLength(0)

    fireEvent.change(input, { target: { value: '70' } })
    fireEvent.click(save)
    expect(latest.current.weightHistory).toHaveLength(1)
    expect(latest.current.weightHistory[0]).toMatchObject({ date: today(), weightKg: 70 })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

const exercise: Exercise = {
  id: 'goblet-squat',
  name: 'Goblet Squat',
  sets: 3,
  reps: '10-12',
  restSeconds: 75,
  category: 'Legs',
  weighted: true,
}

const workout: Workout = {
  id: 'w-test',
  title: 'Full Body A',
  day: 'Monday',
  duration: 45,
  calories: 300,
  difficulty: 'Beginner',
  description: 'Test workout',
  exercises: [exercise],
}

function renderSwap(onClose: () => void, onApply: (replacement: Exercise) => void) {
  return renderApp(
    <SwapExerciseDialog workout={workout} exercise={exercise} onClose={onClose} onApply={onApply} />,
    { profile: { equipment: 'gym', level: 'Beginner' } },
  )
}

describe('SwapExerciseDialog', () => {
  it('shows a loading state while the library JSON loads, then an empty message when nothing matches', async () => {
    let resolveFetch: (res: Response) => void = () => undefined
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((resolve) => { resolveFetch = resolve })))
    renderSwap(vi.fn(), vi.fn())

    fireEvent.change(screen.getByLabelText('Search the exercise library'), { target: { value: 'zzzz' } })
    expect(await screen.findByText('Loading the exercise library…')).toBeTruthy()

    resolveFetch(new Response(JSON.stringify({ exercises: [] }), { status: 200 }))
    expect(await screen.findByText('No exercises match "zzzz" for your equipment and level.')).toBeTruthy()
    expect(screen.queryByText('Loading the exercise library…')).toBeNull()
  })

  it('shows an error message when the library JSON fails to load', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))
    renderSwap(vi.fn(), vi.fn())

    fireEvent.change(screen.getByLabelText('Search the exercise library'), { target: { value: 'squat' } })
    expect(await screen.findByText('The exercise library could not load. Check your connection and try again.')).toBeTruthy()
  })

  it('replaces the exercise and closes when a candidate is picked', async () => {
    const onApply = vi.fn()
    const onClose = vi.fn()
    function Host() {
      const [open, setOpen] = useState(true)
      return open ? (
        <SwapExerciseDialog
          workout={workout}
          exercise={exercise}
          onClose={() => { onClose(); setOpen(false) }}
          onApply={(replacement) => { onApply(replacement); setOpen(false) }}
        />
      ) : null
    }
    renderApp(<Host />, { profile: { equipment: 'gym', level: 'Beginner' } })

    fireEvent.click(screen.getByRole('button', { name: /Leg Press/ }))
    expect(onApply).toHaveBeenCalledTimes(1)
    const replacement = onApply.mock.calls[0][0] as Exercise
    expect(replacement).toMatchObject({ id: 'leg-press', name: 'Leg Press', sets: 3, reps: '10-12', restSeconds: 75, category: 'Legs' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})

describe('Review', () => {
  const thisWeek = localDate(startOfWeek(new Date()))
  const week = new Date().getDay() === 1 ? addDays(thisWeek, -7) : thisWeek

  it('shows an empty state with no data', async () => {
    renderApp(<Review />)

    expect(screen.getByRole('img', { name: 'week score: 0 of 100' })).toBeTruthy()
    expect(screen.getByText('0/3')).toBeTruthy()
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText(/Plan your 3 sessions now/)).toBeTruthy()
    expect(screen.queryByText(/personal records this week/)).toBeNull()
    await waitFor(() => expect(screen.getByRole('heading', { name: /Coach's take/ })).toBeTruthy())
  })

  it('shows a success state from seeded logs for the current week', async () => {
    const food: FoodEntry[] = [0, 1, 2, 3, 4].map((i) => ({
      id: `f${i}`,
      date: addDays(week, i),
      meal: 'lunch',
      name: 'Test meal',
      kcal: 2200,
      protein: 150,
      carbs: 200,
      fat: 70,
      source: 'library',
      createdAt: `${addDays(week, i)}T12:00:00`,
    }))
    const logs: WorkoutLog[] = [0, 2].map((i) => ({
      id: `l${i}`,
      workoutId: 'w-test',
      title: 'Full Body A',
      startedAt: `${addDays(week, i)}T10:00:00`,
      completedAt: `${addDays(week, i)}T11:00:00`,
      duration: 45,
      calories: 300,
      completedExerciseIds: [exercise.id],
    }))
    const state: Partial<AppState> = {
      foodLog: food,
      logs,
      weightHistory: [
        { id: 'w1', date: addDays(week, -3), weightKg: 80.5 },
        { id: 'w2', date: addDays(week, 3), weightKg: 79.5 },
      ],
    }
    renderApp(<Review />, { state })

    expect(screen.getByRole('img', { name: /^week score: [1-9]\d* of 100$/ })).toBeTruthy()
    expect(screen.getByText('2/3')).toBeTruthy()
    expect(screen.getByText('90 min')).toBeTruthy()
    expect(screen.getByText('5/7 days')).toBeTruthy()
    expect(screen.getByText('79.5 kg')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Next week' })).toBeTruthy()
  })
})

describe('AddFood offline and error paths', () => {
  beforeEach(() => {
    window.confirm = vi.fn(() => true) as unknown as typeof window.confirm
  })

  it('shows an offline/connection message on the AI tab when the request cannot reach the server', async () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })
    window.dispatchEvent(new Event('offline'))
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))

    renderApp(<AddFood meal="lunch" initialTab="ai" onClose={vi.fn()} onAdd={vi.fn()} />)

    fireEvent.change(screen.getByPlaceholderText(/Describe what you ate/), { target: { value: '2 eggs and toast' } })
    fireEvent.click(screen.getByRole('button', { name: 'Estimate' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Could not reach the server. Check your connection.')
    expect(screen.getByRole('button', { name: 'Estimate' })).toBeEnabled()
  })

  it('shows a barcode request error instead of a blank panel', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'Barcode lookup failed' }), { status: 502 })))

    renderApp(<AddFood meal="breakfast" initialTab="barcode" onClose={vi.fn()} onAdd={vi.fn()} />)

    fireEvent.change(screen.getByLabelText('Barcode number'), { target: { value: '1234567890123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Look up' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Barcode lookup failed')
    expect(screen.getByLabelText('Barcode number')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Look up' })).toBeEnabled()
  })
})
