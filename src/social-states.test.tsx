// @vitest-environment jsdom
import { useMemo, useState, type ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { MemoryRouter } from 'react-router-dom'
import Challenges from './pages/Challenges'
import Family from './pages/Family'
import Community from './pages/Community'
import { StoreContext, type Store, type SyncStatus } from './storeContext'
import { createInitialState } from './data'
import type { AppState } from './types'
import type { ChallengeBoard, FamilyBoard, SocialResult } from './lib/api'

vi.mock('./lib/api', () => ({
  api: {
    challenges: vi.fn(),
    changeChallenge: vi.fn(),
    familyBoard: vi.fn(),
    changeFamilyBoard: vi.fn(),
    social: vi.fn(),
    saveSocial: vi.fn(),
  },
}))

import { api } from './lib/api'

const mockedApi = vi.mocked(api, true)

const SESSION = { token: 'test-token', email: 'sam@example.com' }

const CHALLENGE_BOARD: ChallengeBoard = {
  today: '2026-12-31',
  items: [
    {
      id: 'c1',
      title: 'Morning mobility',
      start: '2026-12-28',
      end: '2027-01-03',
      duration: 7,
      code: 'abcdef0123456789abcdef0123456789',
      owner: true,
      status: 'active',
      checked: false,
      entries: [
        { nickname: 'FitSam', days: 3, rank: 1, self: true },
        { nickname: 'YogaJoe', days: 2, rank: 2, self: false },
      ],
    },
  ],
}

const FAMILY_EMPTY: FamilyBoard = { joined: true, items: [] }

const FAMILY_SEEDED: FamilyBoard = {
  joined: true,
  items: [
    {
      id: 'f1',
      kind: 'shopping',
      text: 'Bananas and oats',
      date: '2026-12-31',
      done: false,
      canDelete: true,
      responses: 0,
      mine: [],
    },
    {
      id: 'f2',
      kind: 'invite',
      text: 'Saturday park workout',
      date: '2027-01-02',
      done: false,
      canDelete: false,
      responses: 2,
      mine: [],
    },
  ],
}

const SOCIAL_EMPTY: SocialResult = {
  nickname: 'FitSam',
  optedIn: false,
  inviteCode: 'abc123',
  invited: 0,
  leaderboard: { week: '2026-12-28', entries: [], mine: null },
}

const SOCIAL_SEEDED: SocialResult = {
  nickname: 'FitSam',
  optedIn: true,
  inviteCode: 'abc123',
  invited: 3,
  leaderboard: {
    week: '2026-12-28',
    entries: [
      { nickname: 'FitSam', days: 4, rank: 1, self: true },
      { nickname: 'YogaJoe', days: 2, rank: 2, self: false },
    ],
    mine: { nickname: 'FitSam', days: 4, rank: 1, self: true },
  },
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.clear()
  sessionStorage.clear()
  window.history.replaceState({}, '', '/')
})

function renderWithStore(ui: ReactElement, overrides: Partial<Store> = {}, path = '/') {
  const base = createInitialState()
  const initial: AppState = {
    ...base,
    preferences: { ...base.preferences, language: 'en' },
  }
  function Harness() {
    const [state, setState] = useState<AppState>(initial)
    const store = useMemo<Store>(
      () => ({
        state,
        update: (fn) => setState((prev) => fn(prev)),
        replace: (next) => setState(next),
        toast: '',
        notify: () => undefined,
        session: SESSION,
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
      }),
      [state],
    )
    return (
      <StoreContext.Provider value={store}>
        <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
      </StoreContext.Provider>
    )
  }
  return render(<Harness />)
}

describe('Challenges states', () => {
  it('guest sees sign-in prompt and link instead of a blank page', () => {
    renderWithStore(<Challenges />, { session: undefined })

    expect(screen.getByText('Sign in to create or join a challenge.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in / register' })).toHaveAttribute('href', '/profile')
    expect(screen.queryByRole('heading', { name: 'Start or join' })).not.toBeInTheDocument()
    expect(mockedApi.challenges).not.toHaveBeenCalled()
  })

  it('empty board shows the create/join call to action', async () => {
    mockedApi.challenges.mockResolvedValue({ today: '2026-12-31', items: [] })
    renderWithStore(<Challenges />)

    expect(await screen.findByRole('heading', { name: 'Start or join' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create challenge' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Accept invitation & join' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Refresh rankings' })).toBeInTheDocument()
  })

  it('shows a visible error when loading challenges fails and stays usable', async () => {
    mockedApi.challenges.mockRejectedValue(new Error('Server unavailable'))
    renderWithStore(<Challenges />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Server unavailable')
    expect(screen.getByRole('heading', { name: 'Start or join' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Refresh rankings' })).toBeEnabled()
  })

  it('renders seeded challenge title and leaderboard names', async () => {
    mockedApi.challenges.mockResolvedValue(CHALLENGE_BOARD)
    renderWithStore(<Challenges />)

    expect(await screen.findByRole('heading', { name: 'Morning mobility' })).toBeInTheDocument()
    expect(screen.getByText(/#1 FitSam \(you\)/)).toBeInTheDocument()
    expect(screen.getByText(/#2 YogaJoe/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Check in today' })).toBeInTheDocument()
  })

  it('disables actions while a challenge change is pending', async () => {
    mockedApi.challenges.mockResolvedValue(CHALLENGE_BOARD)
    let resolveChange!: (value: ChallengeBoard) => void
    mockedApi.changeChallenge.mockReturnValue(new Promise((resolve) => { resolveChange = resolve }))
    renderWithStore(<Challenges />)

    const checkIn = await screen.findByRole('button', { name: 'Check in today' })
    fireEvent.click(checkIn)

    expect(checkIn).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Refresh rankings' })).toBeInTheDocument()
    resolveChange(CHALLENGE_BOARD)
  })
})

describe('Family states', () => {
  it('guest sees sign-in prompt and link', () => {
    renderWithStore(<Family />, { session: undefined })

    expect(screen.getByText('Sign in to join the shared space and build habits together.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in to use your family space' })).toHaveAttribute('href', '/profile')
    expect(mockedApi.familyBoard).not.toHaveBeenCalled()
  })

  it('shows loading status while the family board is fetched', () => {
    mockedApi.familyBoard.mockReturnValue(new Promise(() => undefined))
    renderWithStore(<Family />)

    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
  })

  it('shows an error with family plan link when loading fails', async () => {
    mockedApi.familyBoard.mockRejectedValue(new Error('Family board failed'))
    renderWithStore(<Family />)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Family board failed')
    expect(screen.getByRole('link', { name: 'View family plan' })).toHaveAttribute('href', '/pro')
  })

  it('offers to join when not joined and disables while pending', async () => {
    mockedApi.familyBoard.mockResolvedValue({ joined: false, items: [] })
    let resolveJoin!: (value: FamilyBoard) => void
    mockedApi.changeFamilyBoard.mockReturnValue(new Promise((resolve) => { resolveJoin = resolve }))
    renderWithStore(<Family />)

    const join = await screen.findByRole('button', { name: 'Agree and join shared space' })
    fireEvent.click(join)
    expect(join).toBeDisabled()
    resolveJoin({ joined: true, items: [] })
  })

  it('shows clear empty messages for each family section', async () => {
    mockedApi.familyBoard.mockResolvedValue(FAMILY_EMPTY)
    renderWithStore(<Family />)

    expect(await screen.findByRole('heading', { name: 'Shared shopping list' })).toBeInTheDocument()
    expect(screen.getAllByText('No items yet.')).toHaveLength(3)
    expect(screen.getByRole('heading', { name: 'Workout invitations' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Shared challenges' })).toBeInTheDocument()
  })

  it('renders seeded family items with their texts', async () => {
    mockedApi.familyBoard.mockResolvedValue(FAMILY_SEEDED)
    renderWithStore(<Family />)

    expect(await screen.findByText('Bananas and oats')).toBeInTheDocument()
    expect(screen.getByText('Saturday park workout')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: "I'll join" })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mark bought' })).toBeInTheDocument()
  })
})

describe('Community states', () => {
  it('guest sees sign-in prompt and link plus public links', () => {
    renderWithStore(<Community />, { session: undefined })

    expect(screen.getByText('Sign in to invite friends and opt into the weekly leaderboard.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in or create an account' })).toHaveAttribute('href', '/profile')
    expect(mockedApi.social).not.toHaveBeenCalled()
  })

  it('shows an error when loading social data fails and keeps links usable', async () => {
    mockedApi.social.mockRejectedValue(new Error('Social service down'))
    renderWithStore(<Community />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Social service down')
    expect(screen.getByRole('link', { name: 'Free friend challenges' })).toHaveAttribute('href', '/challenges')
    expect(screen.getByRole('heading', { name: 'Invite friends' })).toBeInTheDocument()
  })

  it('shows a message when the public leaderboard is empty', async () => {
    mockedApi.social.mockResolvedValue(SOCIAL_EMPTY)
    renderWithStore(<Community />)

    expect(await screen.findByText('No public workout records this week yet.')).toBeInTheDocument()
    expect(screen.getByText('Week of: 2026-12-28')).toBeInTheDocument()
  })

  it('renders seeded nickname, invites and leaderboard entries', async () => {
    mockedApi.social.mockResolvedValue(SOCIAL_SEEDED)
    renderWithStore(<Community />)

    expect(await screen.findByText('3 friends have signed up with your link.')).toBeInTheDocument()
    expect(screen.getByLabelText('Invitation link')).toHaveValue('https://okifit.okimonkey.com/?ref=abc123')
    expect(screen.getByLabelText('Public nickname (avoid your real name or email)')).toHaveValue('FitSam')
    expect(screen.getByText(/#1 FitSam \(you\)/)).toBeInTheDocument()
    expect(screen.getByText(/#2 YogaJoe/)).toBeInTheDocument()
    expect(screen.getByText(/My rank:.*#1/)).toBeInTheDocument()
  })

  it('shows offline sync warning when sync status is offline', async () => {
    mockedApi.social.mockResolvedValue(SOCIAL_SEEDED)
    renderWithStore(<Community />, { syncStatus: 'offline' as SyncStatus })

    expect(await screen.findByText('Cloud sync has not succeeded; rankings may be outdated.')).toBeInTheDocument()
    expect(screen.getByText(/#1 FitSam \(you\)/)).toBeInTheDocument()
  })

  it('shows offline error and retryable page when network is offline and request fails', async () => {
    const offlineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    window.dispatchEvent(new Event('offline'))
    mockedApi.social.mockRejectedValue(new Error('Could not reach the server. Check your connection.'))
    renderWithStore(<Community />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server. Check your connection.')
    expect(screen.getByRole('link', { name: 'Free friend challenges' })).toBeInTheDocument()

    offlineSpy.mockRestore()
    window.dispatchEvent(new Event('online'))
  })

  it('disables save and shows Saving… while save is pending', async () => {
    mockedApi.social.mockResolvedValue(SOCIAL_SEEDED)
    let resolveSave!: (value: { nickname: string; optedIn: boolean; inviteCode: string; invited: number }) => void
    mockedApi.saveSocial.mockReturnValue(new Promise((resolve) => { resolveSave = resolve }))
    renderWithStore(<Community />)

    const save = await screen.findByRole('button', { name: 'Save & refresh' })
    fireEvent.click(save)

    const saving = await screen.findByRole('button', { name: 'Saving…' })
    expect(saving).toBeDisabled()
    resolveSave({ nickname: 'FitSam', optedIn: true, inviteCode: 'abc123', invited: 3 })
  })
})
