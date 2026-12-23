// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { useMemo, useState } from 'react'
import { MemoryRouter } from 'react-router-dom'
import Coach from './pages/Coach'
import { api } from './lib/api'
import { StoreContext, type Store } from './storeContext'
import { createInitialState } from './data'
import type { AppState, Profile } from './types'

let confirmMock: ReturnType<typeof vi.fn>

beforeAll(() => {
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
})

beforeEach(() => {
  confirmMock = vi.fn(() => true)
  window.confirm = confirmMock as unknown as typeof window.confirm
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.clear()
  sessionStorage.clear()
})

type SetupOptions = {
  state?: Partial<AppState>
  profile?: Partial<Profile>
  prefs?: Partial<AppState['preferences']>
  store?: Partial<Store>
}

function Harness({ initial, latest, overrides }: { initial: AppState; latest: { current: AppState }; overrides: Partial<Store> }) {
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
    ...overrides,
  }), [state, latest, overrides])
  return (
    <StoreContext.Provider value={store}>
      <MemoryRouter>
        <Coach />
      </MemoryRouter>
    </StoreContext.Provider>
  )
}

function setup({ state: statePatch = {}, profile = {}, prefs = {}, store = {} }: SetupOptions = {}) {
  const base = createInitialState()
  const initial: AppState = {
    ...base,
    ...statePatch,
    profile: { ...base.profile, name: 'Sam', onboardingComplete: true, goal: 'Build muscle', ...profile },
    preferences: { ...base.preferences, language: 'en', ...prefs },
  }
  const latest = { current: initial }
  render(<Harness initial={initial} latest={latest} overrides={store} />)
  return { latest }
}

describe('coach chat', () => {
  it('leads with a personalized greeting bubble, timestamps, prompt chips and secondary insights', () => {
    setup()
    expect(screen.getByText(/your goal is Build muscle/)).toBeTruthy()
    expect(screen.getByText(/Today you've logged 0 of \d+ kcal/)).toBeTruthy()
    expect(document.querySelectorAll('time').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: "Plan today's workout" })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'What should I eat for dinner?' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Why did my weight go up?' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Adjust my calories' })).toBeTruthy()
    expect(screen.getByText('Insights')).toBeTruthy()
    expect(screen.getByText('Weekly check-in')).toBeTruthy()
  })

  it('sends a suggested prompt when tapped and renders the coach reply with actions', async () => {
    const spy = vi.spyOn(api, 'aiCoach').mockResolvedValue({ reply: '**Full body** today.', actions: ['food-log'] })
    const { latest } = setup()
    fireEvent.click(screen.getByRole('button', { name: "Plan today's workout" }))
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1))
    expect(spy.mock.calls[0][2]).toEqual([{ role: 'user', content: "Plan today's workout" }])
    expect(confirmMock).toHaveBeenCalled()
    expect(await screen.findByText('Full body')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Log food' })).toBeTruthy()
    expect(latest.current.coachChat.map((m) => m.role)).toEqual(['user', 'assistant'])
  })

  it('sends on Enter in the composer and keeps Shift+Enter for a newline', async () => {
    const spy = vi.spyOn(api, 'aiCoach').mockResolvedValue({ reply: 'Got it.' })
    setup()
    const box = screen.getByLabelText('Message your coach…')
    fireEvent.change(box, { target: { value: 'Line one' } })
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true })
    expect(spy).not.toHaveBeenCalled()
    fireEvent.keyDown(box, { key: 'Enter' })
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1))
    expect(spy.mock.calls[0][2]).toEqual([{ role: 'user', content: 'Line one' }])
    expect(await screen.findByText('Got it.')).toBeTruthy()
  })

  it('shows an error bubble with Retry and resends the same message', async () => {
    const spy = vi.spyOn(api, 'aiCoach')
      .mockRejectedValueOnce(new Error('Could not reach the server. Check your connection.'))
      .mockResolvedValueOnce({ reply: 'Back online.' })
    const { latest } = setup()
    fireEvent.click(screen.getByRole('button', { name: 'Adjust my calories' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server. Check your connection.')
    expect(latest.current.coachChat).toHaveLength(0)
    expect((screen.getByLabelText('Message your coach…') as HTMLTextAreaElement).value).toBe('Adjust my calories')
    fireEvent.click(screen.getByRole('button', { name: /Retry/ }))
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('Back online.')).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect(latest.current.coachChat.map((m) => m.role)).toEqual(['user', 'assistant'])
  })

  it('shows a typing indicator while waiting for the reply', async () => {
    let resolveReply: (value: { reply: string }) => void = () => undefined
    const pending = new Promise<{ reply: string }>((resolve) => { resolveReply = resolve })
    const spy = vi.spyOn(api, 'aiCoach').mockReturnValue(pending)
    setup()
    fireEvent.click(screen.getByRole('button', { name: "Plan today's workout" }))
    expect(await screen.findByRole('status', { name: 'Thinking...' })).toBeTruthy()
    resolveReply({ reply: 'Done.' })
    expect(await screen.findByText('Done.')).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull())
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('renders the Chinese greeting and prompt chips', () => {
    setup({ prefs: { language: 'zh' } })
    expect(screen.getByText(/你的目标是增肌/)).toBeTruthy()
    expect(screen.getByRole('button', { name: '安排今天的训练' })).toBeTruthy()
    expect(screen.getByText('洞察')).toBeTruthy()
  })
})
