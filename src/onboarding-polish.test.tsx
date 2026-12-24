// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useMemo, useState, type ComponentType } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { StoreContext, type Store } from './storeContext'
import { createInitialState } from './data'
import type { AppState, Profile } from './types'

const OnboardingRef: { current: ComponentType | null } = { current: null }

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
  const mod = await import('./pages/Onboarding')
  OnboardingRef.current = mod.default
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
})

function Harness({ initial, latest }: { initial: AppState; latest: { current: AppState } }) {
  const [state, setState] = useState(initial)
  const store = useMemo<Store>(() => ({
    state,
    update: (fn, _message) => {
      setState((prev) => {
        const next = fn(prev)
        latest.current = next
        return next
      })
    },
    replace: (next, _message) => {
      latest.current = next
      setState(next)
    },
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
  }), [state, latest])
  const Screen = OnboardingRef.current
  if (!Screen) throw new Error('Onboarding not loaded')
  return (
    <StoreContext.Provider value={store}>
      <MemoryRouter>
        <Screen />
      </MemoryRouter>
    </StoreContext.Provider>
  )
}

function setup({ profile = {}, prefs = {} }: {
  profile?: Partial<Profile>
  prefs?: Partial<AppState['preferences']>
} = {}) {
  const base = createInitialState()
  const initial: AppState = {
    ...base,
    profile: { ...base.profile, ...profile },
    preferences: { ...base.preferences, ...prefs },
  }
  const latest = { current: initial }
  const view = render(<Harness initial={initial} latest={latest} />)
  return { latest, container: view.container }
}

const heading = (name: string) => screen.findByRole('heading', { name })
const primaryAction = () => document.querySelector<HTMLButtonElement>('.ob-actions .primary-button')

describe('onboarding polish', () => {
  it('selects option cards by click and by keyboard', async () => {
    setup({ profile: { name: 'Neal' } })
    expect(await heading('Your goal')).toBeTruthy()
    // Click selects a goal card and advances.
    fireEvent.click(screen.getByRole('radio', { name: /Build muscle/ }))
    expect(await heading('About you')).toBeTruthy()
    fireEvent.click(primaryAction()!)
    expect(await heading('Training rhythm')).toBeTruthy()

    // Click selects an experience card.
    const intermediate = screen.getByRole('radio', { name: /Intermediate/ })
    fireEvent.click(intermediate)
    expect(intermediate.getAttribute('aria-checked')).toBe('true')

    // Enter selects the next card.
    const advanced = screen.getByRole('radio', { name: /Advanced/ })
    advanced.focus()
    fireEvent.keyDown(advanced, { key: 'Enter' })
    expect(advanced.getAttribute('aria-checked')).toBe('true')
    expect(intermediate.getAttribute('aria-checked')).toBe('false')

    // Space selects a days-per-week chip and an equipment card.
    const fourDays = screen.getByRole('radio', { name: '4' })
    fourDays.focus()
    fireEvent.keyDown(fourDays, { key: ' ' })
    expect(fourDays.getAttribute('aria-checked')).toBe('true')

    const dumbbells = screen.getByRole('radio', { name: /Dumbbells at home/ })
    dumbbells.focus()
    fireEvent.keyDown(dumbbells, { key: 'Enter' })
    expect(dumbbells.getAttribute('aria-checked')).toBe('true')
  })

  it('changes number stepper values with the plus and minus buttons', async () => {
    setup({ profile: { name: 'Neal' } })
    fireEvent.click(primaryAction()!)
    expect(await heading('About you')).toBeTruthy()

    const year = new Date().getFullYear()
    const birth = screen.getByLabelText('Birth year') as HTMLInputElement
    expect(birth.value).toBe(String(year - 30))
    fireEvent.click(screen.getByRole('button', { name: 'Increase Birth year' }))
    expect(birth.value).toBe(String(year - 29))
    fireEvent.click(screen.getByRole('button', { name: 'Decrease Birth year' }))
    expect(birth.value).toBe(String(year - 30))

    const weight = screen.getByLabelText('Weight (kg)') as HTMLInputElement
    expect(weight.value).toBe('72')
    fireEvent.click(screen.getByRole('button', { name: 'Increase Weight (kg)' }))
    expect(weight.value).toBe('73')
    fireEvent.click(screen.getByRole('button', { name: 'Decrease Weight (kg)' }))
    expect(weight.value).toBe('72')
  })

  it('shows calories, macros, a projection and Start my plan in the plan reveal', async () => {
    const { latest } = setup({ profile: { name: 'Neal', goal: 'Lose fat' }, prefs: { reducedMotion: true } })
    fireEvent.click(primaryAction()!)
    expect(await heading('About you')).toBeTruthy()
    fireEvent.click(primaryAction()!)
    expect(await heading('Training rhythm')).toBeTruthy()
    fireEvent.click(primaryAction()!)
    expect(await heading('Daily activity and food')).toBeTruthy()
    fireEvent.click(primaryAction()!)

    expect(await heading('Your plan is ready')).toBeTruthy()
    expect(screen.getByText('Daily calories')).toBeTruthy()
    expect(screen.getByText(/kcal/)).toBeTruthy()
    expect(screen.getByText(/P \d+ g · C \d+ g · F \d+ g/)).toBeTruthy()
    expect(screen.getByText(/sessions \/ week/)).toBeTruthy()
    expect(screen.getByRole('img', { name: /→/ })).toBeTruthy()

    const start = screen.getByRole('button', { name: 'Start my plan' })
    fireEvent.click(start)
    await waitFor(() => expect(latest.current.profile.onboardingComplete).toBe(true))
    expect(latest.current.planSource).toBe('generated')
    expect(latest.current.workouts.length).toBeGreaterThan(0)
  })
})
