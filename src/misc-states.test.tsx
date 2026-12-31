// @vitest-environment jsdom
import { useMemo, useState, type ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { LabelPhotoButton } from './components/nutrition/LabelPhotoButton'
import Review from './pages/Review'
import Admin from './pages/Admin'
import { StoreContext, type Store } from './storeContext'
import { createInitialState } from './data'
import type { AppState } from './types'
import type { AdminStats, LabelReading } from './lib/api'

const apiMocks = vi.hoisted(() => ({
  aiLabel: vi.fn(),
  aiCoach: vi.fn(),
  adminStats: vi.fn(),
  adminUsers: vi.fn(),
  adminAccess: vi.fn(),
  adminLaunch: vi.fn(),
  adminStudio: vi.fn(),
  adminAudit: vi.fn(),
}))

vi.mock('./lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./lib/api')>()
  return {
    ...actual,
    api: {
      ...actual.api,
      aiLabel: apiMocks.aiLabel,
      aiCoach: apiMocks.aiCoach,
      adminStats: apiMocks.adminStats,
      adminUsers: apiMocks.adminUsers,
      adminAccess: apiMocks.adminAccess,
      adminLaunch: apiMocks.adminLaunch,
      adminStudio: apiMocks.adminStudio,
      adminAudit: apiMocks.adminAudit,
    },
  }
})
vi.mock('./lib/aiConsent', () => ({ confirmAiRequest: () => true }))
vi.mock('./lib/photo', () => ({ toJpegDataUrl: vi.fn(async () => 'data:image/jpeg;base64,AAAA') }))

const PRICE = { currency: 'usd', amount: 999 }

function makeStats(over: Partial<AdminStats> = {}): AdminStats {
  return {
    money: { since: 0, currencies: [], note: '' },
    growth: { referrals: 0, referredPayers: 0, campaigns: [] },
    version: '4.7.0',
    users: { total: 0, verified: 0, new7d: 0, active1d: 0, active7d: 0, active30d: 0 },
    records: 0,
    subscriptions: {
      pro: 0,
      trialing: 0,
      monthly: 0,
      yearly: 0,
      canceling: 0,
      prices: { monthly: PRICE, yearly: PRICE, family: PRICE },
    },
    billing: false,
    events: [],
    errors: [],
    backups: [],
    ai: true,
    mail: true,
    ...over,
  }
}

beforeEach(() => {
  vi.resetAllMocks()
  apiMocks.adminStats.mockResolvedValue(makeStats())
  apiMocks.adminUsers.mockResolvedValue({ items: [], total: 0, offset: 0 })
  apiMocks.adminLaunch.mockResolvedValue({ checks: [], note: '' })
  apiMocks.adminStudio.mockResolvedValue({ checkedAt: 0, apps: [] })
  apiMocks.adminAudit.mockResolvedValue({ items: [] })
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
  vi.restoreAllMocks()
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
  window.dispatchEvent(new Event('online'))
})

function renderWithStore(
  ui: ReactElement,
  opts: { overrides?: Partial<Store>; path?: string } = {},
) {
  const base = createInitialState()
  const initial: AppState = {
    ...base,
    preferences: { ...base.preferences, language: 'en' },
  }
  const overrides = opts.overrides ?? {}
  function Harness() {
    const [state, setState] = useState<AppState>(initial)
    const store = useMemo<Store>(
      () => ({
        state,
        update: (fn) => setState((prev) => fn(prev)),
        replace: (next) => setState(next),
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
      }),
      [state, overrides],
    )
    return (
      <StoreContext.Provider value={store}>
        <MemoryRouter initialEntries={[opts.path ?? '/']}>{ui}</MemoryRouter>
      </StoreContext.Provider>
    )
  }
  return render(<Harness />)
}

const reading: LabelReading = {
  name: 'Oat Bar',
  brand: 'Acme',
  servingGrams: 40,
  per100: { kcal: 420, protein: 9, carbs: 62, fat: 15 },
  confidence: 'high',
  mismatch: false,
}

describe('LabelPhotoButton states', () => {
  it('shows a visible error when offline and becomes usable again for a retry', async () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })
    window.dispatchEvent(new Event('offline'))
    apiMocks.aiLabel.mockRejectedValueOnce(new Error('Could not reach the server. Check your connection.'))
    const onRead = vi.fn()
    renderWithStore(<LabelPhotoButton token="tok" onRead={onRead} />, {
      overrides: { ai: { enabled: true, vision: true } },
    })

    const input = screen.getByLabelText('Photo of the nutrition label')
    fireEvent.change(input, { target: { files: [new File(['x'], 'label.jpg', { type: 'image/jpeg' })] } })

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Could not reach the server. Check your connection.')
    await waitFor(() => expect(screen.getByText('Read the label with a photo')).toBeInTheDocument())
    expect(screen.queryByText('Reading the label…')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Photo of the nutrition label')).not.toBeDisabled()
    expect(onRead).not.toHaveBeenCalled()

    apiMocks.aiLabel.mockResolvedValueOnce({ label: reading })
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
    window.dispatchEvent(new Event('online'))
    fireEvent.change(screen.getByLabelText('Photo of the nutrition label'), {
      target: { files: [new File(['x'], 'label2.jpg', { type: 'image/jpeg' })] },
    })
    await waitFor(() => expect(onRead).toHaveBeenCalledWith(reading))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('is hidden when vision is off', () => {
    const { container } = renderWithStore(<LabelPhotoButton token="tok" onRead={vi.fn()} />, {
      overrides: { ai: { enabled: true, vision: false } },
    })
    expect(container).toBeEmptyDOMElement()
    expect(screen.queryByLabelText('Photo of the nutrition label')).not.toBeInTheDocument()
  })
})

describe('Review states', () => {
  it('shows an error but keeps the review visible when the AI request fails offline', async () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })
    window.dispatchEvent(new Event('offline'))
    apiMocks.aiCoach.mockRejectedValue(new Error('Could not reach the server. Check your connection.'))
    renderWithStore(<Review />, {
      overrides: {
        session: { token: 'test-token', email: 'sam@example.com' },
        ai: { enabled: true, vision: false },
      },
    })

    expect(screen.getByText('0/3')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Day by day' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Next week' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: "Get the coach's review" }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Could not reach the server. Check your connection.')
    expect(screen.getByText('0/3')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Day by day' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Next week' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: "Coach's take" })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: "Get the coach's review" })).toBeEnabled()
    expect(screen.queryByText('Thinking…')).not.toBeInTheDocument()
  })
})

describe('Admin states', () => {
  const adminOverrides: Partial<Store> = {
    account: { verified: true, admin: true, mail: true },
  }

  it('redirects a non-admin user to profile without showing admin data', async () => {
    renderWithStore(
      <Routes>
        <Route path="/admin" element={<Admin />} />
        <Route path="/profile" element={<p>Profile page</p>} />
      </Routes>,
      {
        path: '/admin',
        overrides: { account: { verified: true, admin: false, mail: true } },
      },
    )

    expect(await screen.findByText('Profile page')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Usage & health' })).not.toBeInTheDocument()
    expect(screen.queryByText('Users')).not.toBeInTheDocument()
    expect(screen.queryByText('Synced records')).not.toBeInTheDocument()
  })

  it('shows an error when the admin stats request fails', async () => {
    apiMocks.adminStats.mockRejectedValue(new Error('Admin stats unavailable'))
    renderWithStore(<Admin />, { path: '/admin', overrides: adminOverrides })

    expect(await screen.findByText('Admin stats unavailable')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Usage & health' })).toBeInTheDocument()
    expect(screen.queryByText('Synced records')).not.toBeInTheDocument()
  })

  it('renders the seeded numbers after a successful user admin load', async () => {
    apiMocks.adminStats.mockResolvedValue(
      makeStats({
        users: { total: 142, verified: 130, new7d: 33, active1d: 51, active7d: 122, active30d: 210 },
        records: 1234,
        contributions: 7,
        family: 6,
        subscriptions: {
          pro: 9,
          trialing: 2,
          monthly: 5,
          yearly: 4,
          canceling: 1,
          prices: { monthly: PRICE, yearly: PRICE, family: PRICE },
        },
        billing: true,
        events: [
          { day: '2026-12-30', name: 'app_open', count: 4 },
          { day: '2026-12-30', name: 'workout_complete', count: 8 },
          { day: '2026-12-31', name: 'workout_complete', count: 3 },
        ],
        errors: [],
        backups: [{ name: 'backup-1.json', size: 4096 }],
      }),
    )
    renderWithStore(<Admin />, { path: '/admin', overrides: adminOverrides })

    expect(await screen.findByText('142')).toBeInTheDocument()
    expect(screen.getByText('130 verified')).toBeInTheDocument()
    expect(screen.getByText('51')).toBeInTheDocument()
    expect(screen.getByText('122 this week')).toBeInTheDocument()
    expect(screen.getByText('33')).toBeInTheDocument()
    expect(screen.getByText('210 active in 30 days')).toBeInTheDocument()
    expect(screen.getByText('1,234')).toBeInTheDocument()
    expect(screen.getByText('7 barcodes added by users')).toBeInTheDocument()
    expect(screen.getByText('9')).toBeInTheDocument()
    expect(screen.getByText('2 in trial')).toBeInTheDocument()
    expect(screen.getByText('1')).toBeInTheDocument()
    expect(screen.getByText('Workouts completed')).toBeInTheDocument()
    expect(screen.getByText('11')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '4 KB' })).toBeInTheDocument()
    expect(screen.getByText('No errors reported.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
