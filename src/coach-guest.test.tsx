// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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

describe('coach guest state', () => {
  it('shows the local greeting, prompt chips, composer and desktop rail without an account', () => {
    setup({ store: guestStore })
    expect(screen.getByText(/your goal is Build muscle/)).toBeTruthy()
    expect(screen.getByRole('button', { name: "Plan today's workout" })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'What should I eat for dinner?' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Why did my weight go up?' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Adjust my calories' })).toBeTruthy()
    expect(screen.getByLabelText('Message your coach…')).toBeTruthy()
    expect(screen.getByText('Today at a glance')).toBeTruthy()
    expect(screen.getByText('Try asking')).toBeTruthy()
  })

  it('answers a guest chip with the user bubble and the sign-in CTA reply without calling the API', () => {
    const spy = vi.spyOn(api, 'aiCoach').mockResolvedValue({ reply: 'should not be used' })
    const { latest } = setup({ store: guestStore })
    fireEvent.click(screen.getByRole('button', { name: "Plan today's workout" }))
    const log = screen.getByRole('log')
    expect(within(log).getByText("Plan today's workout")).toBeTruthy()
    expect(within(log).getByText(/With a free account, your AI coach/)).toBeTruthy()
    expect(within(log).getByRole('link', { name: 'Sign in or create a free account' })).toHaveAttribute('href', '/profile')
    expect(spy).not.toHaveBeenCalled()
    expect(confirmMock).not.toHaveBeenCalled()
    expect(latest.current.coachChat).toHaveLength(0)
  })

  it('shows the CTA reply when a guest sends from the composer', () => {
    const spy = vi.spyOn(api, 'aiCoach').mockResolvedValue({ reply: 'should not be used' })
    setup({ store: guestStore })
    const box = screen.getByLabelText('Message your coach…')
    fireEvent.change(box, { target: { value: 'I am hungry after training' } })
    fireEvent.keyDown(box, { key: 'Enter' })
    const log = screen.getByRole('log')
    expect(within(log).getByText('I am hungry after training')).toBeTruthy()
    expect(within(log).getByRole('link', { name: 'Sign in or create a free account' })).toHaveAttribute('href', '/profile')
    expect(spy).not.toHaveBeenCalled()
  })

  it('renders the desktop rail snapshot and prompt list', () => {
    setup()
    expect(screen.getByRole('complementary', { name: 'Today at a glance' })).toBeTruthy()
    expect(screen.getByText('Calories left')).toBeTruthy()
    expect(screen.getByText('Workout today')).toBeTruthy()
    expect(screen.getByText('Streak')).toBeTruthy()
    expect(screen.getByText(/\d+ kcal left/)).toBeTruthy()
    expect(screen.getByText(/\d+-day streak/)).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /^Ask: / })).toHaveLength(4)
  })

  it('translates the new guest and rail strings into Chinese', () => {
    setup({ prefs: { language: 'zh' }, store: guestStore })
    expect(screen.getByText('今日一览')).toBeTruthy()
    expect(screen.getByText('可以这样问')).toBeTruthy()
    expect(screen.getByText('连续记录')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '安排今天的训练' }))
    const log = screen.getByRole('log')
    expect(within(log).getByText(/AI 教练会结合你的计划/)).toBeTruthy()
    expect(within(log).getByRole('link', { name: '登录或创建免费账号' })).toHaveAttribute('href', '/profile')
  })

  it('shows the first-load skeleton briefly, then reveals the conversation', async () => {
    setup({ store: guestStore })
    expect(document.querySelector('.coach-first-load')).toBeTruthy()
    await waitFor(() => expect(document.querySelector('.coach-first-load')).toBeNull(), { timeout: 1500 })
  })
})
