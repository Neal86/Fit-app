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

const guestStore: Partial<Store> = { session: undefined, account: undefined }

describe('coach mobile chat', () => {
  it('fills an empty thread with the greeting, a today snapshot and prompt chips', () => {
    setup()
    expect(screen.getByText(/your goal is Build muscle/)).toBeTruthy()
    expect(document.querySelector('.coach-thread-fill')).toBeTruthy()
    expect(screen.getByText('Today so far')).toBeTruthy()
    expect(screen.getByText('Left to eat')).toBeTruthy()
    expect(screen.getByText('Training today')).toBeTruthy()
    expect(screen.getByText('Current goal')).toBeTruthy()
    expect(screen.getByText('Build muscle')).toBeTruthy()
    expect(screen.getByText(/\d+ kcal (to go|over)/)).toBeTruthy()
    expect(document.querySelectorAll('.coach-thread-suggestions .coach-chip')).toHaveLength(4)
    expect(screen.getAllByRole('button', { name: "Plan today's workout" })).toHaveLength(1)
  })

  it('keeps chips, the composer and a sign-in CTA for guests', () => {
    setup({ store: guestStore })
    expect(document.querySelector('.coach-thread-fill')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: "Plan today's workout" })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'What should I eat for dinner?' })).toBeTruthy()
    const box = screen.getByLabelText('Message your coach…')
    expect(box).toBeTruthy()
    expect(box.getAttribute('placeholder')).toContain('What should I eat for dinner?')
    expect(screen.getByRole('button', { name: 'Send' })).toHaveAttribute('type', 'submit')
    expect(screen.getByRole('link', { name: 'Sign in or create a free account' })).toHaveAttribute('href', '/profile')
  })

  it('shows the typing indicator while waiting for a reply and restores chips afterwards', async () => {
    let resolveReply: (value: { reply: string }) => void = () => undefined
    const pending = new Promise<{ reply: string }>((resolve) => { resolveReply = resolve })
    const spy = vi.spyOn(api, 'aiCoach').mockReturnValue(pending)
    setup()
    fireEvent.click(screen.getByRole('button', { name: "Plan today's workout" }))
    expect(await screen.findByRole('status', { name: 'Thinking...' })).toBeTruthy()
    expect(document.querySelector('.coach-thread-fill')).toBeNull()
    expect(screen.getAllByRole('button', { name: "Plan today's workout" })).toHaveLength(1)
    resolveReply({ reply: 'Try a 20 minute full body session.' })
    expect(await screen.findByText('Try a 20 minute full body session.')).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull())
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('shows the error bubble with Retry after a failed send', async () => {
    vi.spyOn(api, 'aiCoach').mockRejectedValueOnce(new Error('Could not reach the server.'))
    setup()
    fireEvent.click(screen.getByRole('button', { name: "Plan today's workout" }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.')
    expect(screen.getByRole('button', { name: /Retry/ })).toBeEnabled()
    expect(document.querySelector('.coach-thread-fill')).toBeNull()
  })

  it('translates the new glance card, suggestions and example placeholder into Chinese', () => {
    setup({ prefs: { language: 'zh' } })
    expect(screen.getByText('今日概况')).toBeTruthy()
    expect(screen.getByText('还可摄入')).toBeTruthy()
    expect(screen.getByText('今天的训练')).toBeTruthy()
    expect(screen.getByText('当前目标')).toBeTruthy()
    expect(screen.getByText('增肌')).toBeTruthy()
    expect(screen.getByText('推荐提问')).toBeTruthy()
    expect(screen.getByRole('button', { name: '安排今天的训练' })).toBeTruthy()
    expect(screen.getByPlaceholderText(/晚餐吃什么好/)).toBeTruthy()
  })
})
