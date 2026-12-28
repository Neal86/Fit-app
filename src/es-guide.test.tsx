// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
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

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => false } }))
vi.mock('@capacitor/app', () => ({ App: { addListener: vi.fn() } }))
vi.mock('@capacitor/haptics', () => ({ Haptics: { impact: vi.fn() }, ImpactStyle: { Medium: 'MEDIUM' } }))
vi.mock('@capacitor/network', () => ({ Network: { addListener: vi.fn() } }))
vi.mock('@capacitor/status-bar', () => ({ StatusBar: { setStyle: vi.fn(), setBackgroundColor: vi.fn() }, Style: { Light: 'LIGHT' } }))

import { MemoryRouter } from 'react-router-dom'
import { StoreProvider } from './store'
import { createInitialState } from './data'
import { STORAGE_KEY } from './lib/storage'
import { EXERCISE_INFO } from './lib/exerciseInfo'
import { ES_EXGUIDE } from './i18n/es'
import { ExerciseGuide } from './components/ExerciseGuide'
import { scheduleReminders } from './native'

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

afterEach(() => cleanup())

function seed(language: 'en' | 'zh' | 'es' = 'es') {
  const state = createInitialState()
  state.profile = { ...state.profile, name: 'Sam', onboardingComplete: true }
  state.preferences = { ...state.preferences, language }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  return state
}

describe('Spanish exercise guides and reminders (FIT-PEER-10)', () => {
  it('has a Spanish guide for every exercise with matching step counts and non-empty tip and muscles', () => {
    const ids = Object.keys(EXERCISE_INFO)
    expect(ids.length).toBeGreaterThan(0)
    for (const id of ids) {
      const entry = ES_EXGUIDE[id]
      expect(entry, id).toBeTruthy()
      expect(entry.steps, id).toHaveLength(EXERCISE_INFO[id].en.steps.length)
      expect(entry.tip.trim().length, id).toBeGreaterThan(0)
      expect(entry.muscles.trim().length, id).toBeGreaterThan(0)
    }
  })

  it('renders the Spanish guide steps in ExerciseGuide for language es', () => {
    const state = seed('es')
    const exercise = { ...state.workouts[0].exercises[0], id: 'back-squat', name: 'Barbell Squat' }
    render(
      <MemoryRouter>
        <StoreProvider>
          <ExerciseGuide exercise={exercise} onClose={() => undefined} />
        </StoreProvider>
      </MemoryRouter>,
    )
    expect(screen.getByText(ES_EXGUIDE['back-squat'].steps[0])).toBeInTheDocument()
    expect(screen.getByText(ES_EXGUIDE['back-squat'].tip)).toBeInTheDocument()
  })

  it('accepts es in scheduleReminders', async () => {
    const state = seed('es')
    const result: boolean = await scheduleReminders(false, state.workouts, '08:00', 'es')
    expect(result).toBe(false)
  })

  it('keeps the English guide unchanged for language en', () => {
    const state = seed('en')
    const exercise = { ...state.workouts[0].exercises[0], id: 'back-squat', name: 'Barbell Squat' }
    const view = render(
      <MemoryRouter>
        <StoreProvider>
          <ExerciseGuide exercise={exercise} onClose={() => undefined} />
        </StoreProvider>
      </MemoryRouter>,
    )
    expect(screen.getByText(EXERCISE_INFO['back-squat'].en.steps[0])).toBeInTheDocument()
    view.unmount()
  })
})
