// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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
import { STORAGE_KEY, isPristine, mergeStates, migrate } from './lib/storage'
import { addDays, shortDate, today } from './lib/dates'
import type { AppState, MedDose } from './types'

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

function seed(glp1Enabled?: boolean, mutate?: (state: AppState) => void) {
  const state = createInitialState()
  state.profile = { ...state.profile, name: 'Sam', onboardingComplete: true }
  state.preferences = { ...state.preferences, language: 'en' }
  state.profile = { ...state.profile, glp1: glp1Enabled }
  mutate?.(state)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  return state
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

const dose = (over: Partial<MedDose>): MedDose => ({
  id: 'd1',
  date: today(),
  medication: 'semaglutide',
  doseMg: 0.5,
  createdAt: new Date().toISOString(),
  ...over,
})

describe('GLP-1 medication log', () => {
  it('is hidden when tracking is off and shown when enabled', () => {
    seed(false)
    const { unmount } = renderProgress()
    expect(screen.queryByText('GLP-1 log')).not.toBeInTheDocument()
    unmount()
    cleanup()

    seed(true)
    renderProgress()
    expect(screen.getByText('GLP-1 log')).toBeInTheDocument()
    expect(screen.getByText('No doses logged yet.')).toBeInTheDocument()
  })

  it('logs a dose, saves it to medLog and shows the next dose 7 days later', async () => {
    seed(true)
    renderProgress()

    fireEvent.click(screen.getByRole('button', { name: 'Log dose' }))
    fireEvent.change(screen.getByLabelText('Dose (mg)'), { target: { value: '0.5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save dose' }))

    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as AppState
      expect(saved.medLog).toHaveLength(1)
      expect(saved.medLog[0]).toMatchObject({ medication: 'semaglutide', doseMg: 0.5, date: today() })
    })
    expect(screen.getByTestId('glp1-next-dose')).toHaveTextContent(shortDate(addDays(today(), 7)))
  })

  it('uses a 1-day next dose for liraglutide', async () => {
    seed(true)
    renderProgress()

    fireEvent.click(screen.getByRole('button', { name: 'Log dose' }))
    fireEvent.change(screen.getByLabelText('Medication'), { target: { value: 'liraglutide' } })
    fireEvent.change(screen.getByLabelText('Dose (mg)'), { target: { value: '0.6' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save dose' }))

    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as AppState
      expect(saved.medLog[0]?.medication).toBe('liraglutide')
    })
    expect(screen.getByTestId('glp1-next-dose')).toHaveTextContent(shortDate(addDays(today(), 1)))
  })

  it('is not pristine once a dose exists', () => {
    expect(isPristine({ ...createInitialState(), medLog: [dose({})] })).toBe(false)
    expect(isPristine(createInitialState())).toBe(true)
  })
})

describe('GLP-1 storage normalize and merge', () => {
  it('migrate keeps medLog entries', () => {
    const state = createInitialState()
    state.medLog = [dose({ id: 'a', medication: 'tirzepatide', doseMg: 2.5 })]
    const restored = migrate(JSON.parse(JSON.stringify(state)))
    expect(restored?.medLog).toEqual(state.medLog)
  })

  it('mergeStates unions medLog from local and remote', () => {
    const local = createInitialState()
    local.updatedAt = 1
    local.medLog = [dose({ id: 'local-1' })]
    const remote = createInitialState()
    remote.updatedAt = 2
    remote.medLog = [dose({ id: 'remote-1', medication: 'tirzepatide' })]
    const merged = mergeStates(local, remote)
    expect(merged.medLog.map((d) => d.id).sort()).toEqual(['local-1', 'remote-1'])
  })
})
