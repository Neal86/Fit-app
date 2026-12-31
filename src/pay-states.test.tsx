// @vitest-environment jsdom
import { useMemo, useState, type ComponentType, type ReactElement } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { MemoryRouter } from 'react-router-dom'
import { UpgradeSheet } from './components/UpgradeSheet'
import Pro from './pages/Pro'
import NativePro from './pages/NativePro'
import * as purchases from './lib/purchases'
import { PRO_FEATURES } from './lib/pro'
import { StoreContext, type Store } from './storeContext'
import { createInitialState } from './data'
import { MEALPLAN_STORAGE_KEY } from './lib/mealPlan'
import type { BillingConfig } from './lib/api'
import type { AppState } from './types'

vi.mock('./lib/purchases', () => ({
  storeOffers: vi.fn(),
  storePurchase: vi.fn(),
  storeRestore: vi.fn(),
}))

const NutritionRef: { current: ComponentType | null } = { current: null }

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
  const mod = await import('./pages/Nutrition')
  NutritionRef.current = mod.default
})

beforeEach(() => {
  vi.mocked(purchases.storeOffers).mockReset()
  vi.mocked(purchases.storePurchase).mockReset()
  vi.mocked(purchases.storeRestore).mockReset()
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
})

const initialBase = (): AppState => {
  const base = createInitialState()
  return {
    ...base,
    profile: { ...base.profile, name: 'Sam', onboardingComplete: true },
    preferences: { ...base.preferences, language: 'en' },
  }
}

function makeStore(state: AppState, overrides: Partial<Store> = {}): Store {
  return {
    state,
    update: (fn) => fn(state),
    replace: () => undefined,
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
  }
}

function renderWithStore(ui: ReactElement, overrides: Partial<Store> = {}) {
  const initial = initialBase()
  function Harness() {
    const [state, setState] = useState<AppState>(initial)
    const store = useMemo<Store>(() => makeStore(state, {
      update: (fn) => setState((prev) => fn(prev)),
      replace: (next) => setState(next),
      ...overrides,
    }), [state])
    return (
      <StoreContext.Provider value={store}>
        <MemoryRouter>{ui}</MemoryRouter>
      </StoreContext.Provider>
    )
  }
  return render(<Harness />)
}

describe('UpgradeSheet', () => {
  it('shows the reason text and every Pro feature title', () => {
    renderWithStore(<UpgradeSheet reason="Meal plans are part of Pro." onClose={() => undefined} />)
    const dialog = screen.getByRole('dialog', { name: 'Unlock okifit Pro' })
    expect(within(dialog).getByText('Meal plans are part of Pro.')).toBeVisible()
    for (const feature of PRO_FEATURES) {
      expect(within(dialog).getByText(feature.title)).toBeVisible()
    }
  })

  it('closes with Not now and links to /pro with See Pro plans', () => {
    const onClose = vi.fn()
    renderWithStore(<UpgradeSheet reason="" onClose={onClose} />)
    const dialog = screen.getByRole('dialog', { name: 'Unlock okifit Pro' })

    fireEvent.click(within(dialog).getByRole('button', { name: 'Not now' }))
    expect(onClose).toHaveBeenCalledTimes(1)

    const link = within(dialog).getByRole('link', { name: 'See Pro plans' })
    expect(link).toHaveAttribute('href', '/pro')
    fireEvent.click(link)
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})

describe('PlanPicker', () => {
  const CUSTOM_BILLING: BillingConfig = {
    enabled: true,
    family: false,
    prices: {
      monthly: { amount: 1000, currency: 'usd' },
      yearly: { amount: 8400, currency: 'usd' },
    },
    trialDays: 0,
    freeAiWeekly: 5,
  }

  it('changes the selected plan and visible price on selection', () => {
    renderWithStore(<Pro />, { billing: CUSTOM_BILLING })
    const group = screen.getByRole('radiogroup', { name: 'Billing period' })
    const yearly = within(group).getByRole('radio', { name: /Yearly/ })
    const monthly = within(group).getByRole('radio', { name: /Monthly/ })

    expect(yearly).toHaveAttribute('aria-checked', 'true')
    expect(monthly).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('button', { name: 'Subscribe for $84.00' })).toBeInTheDocument()

    fireEvent.click(monthly)
    expect(monthly).toHaveAttribute('aria-checked', 'true')
    expect(yearly).toHaveAttribute('aria-checked', 'false')
    expect(within(monthly).getByText('$10.00')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Subscribe for $10.00' })).toBeInTheDocument()

    fireEvent.click(yearly)
    expect(yearly).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('button', { name: 'Subscribe for $84.00' })).toBeInTheDocument()
  })

  it('shows a yearly saving label that matches the displayed monthly and yearly prices', () => {
    renderWithStore(<Pro />, { billing: CUSTOM_BILLING })
    const group = screen.getByRole('radiogroup', { name: 'Billing period' })
    const yearly = within(group).getByRole('radio', { name: /Yearly/ })
    const monthly = within(group).getByRole('radio', { name: /Monthly/ })

    expect(yearly).toHaveTextContent('$7.00/month')
    expect(within(yearly).getByText('$84.00 billed yearly')).toBeVisible()
    expect(monthly).toHaveTextContent('$10.00/month')

    const monthlyCents = 1000
    const yearlyCents = 8400
    const expectedSaving = Math.round((1 - yearlyCents / (monthlyCents * 12)) * 100)
    expect(expectedSaving).toBe(30)
    expect(within(yearly).getByText(`Save ${expectedSaving}%`)).toBeVisible()
  })
})

type NativeOffer = Awaited<ReturnType<typeof purchases.storeOffers>>[number]

const OFFER = {
  identifier: 'pro-monthly',
  packageType: 'MONTHLY',
  product: {
    title: 'Pro Monthly',
    description: 'Monthly Pro access',
    priceString: '$9.99',
    subscriptionPeriod: 'P1M',
  },
} as unknown as NativeOffer

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

describe('NativePro', () => {
  it('shows the loading state while products load, then the offers', async () => {
    const pending = deferred<NativeOffer[]>()
    vi.mocked(purchases.storeOffers).mockReturnValue(pending.promise)
    renderWithStore(<NativePro />)

    expect(screen.getByRole('status')).toHaveTextContent('Loading store prices…')
    expect(screen.queryByRole('heading', { name: 'Pro Monthly' })).not.toBeInTheDocument()

    await act(async () => { pending.resolve([OFFER]) })
    await waitFor(() => expect(screen.queryByText('Loading store prices…')).not.toBeInTheDocument())
    expect(screen.getByRole('heading', { name: 'Pro Monthly' })).toBeVisible()
    expect(screen.getByText('$9.99 · per month')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Restore purchases' })).toBeVisible()
  })

  it('shows an error when loading store products fails', async () => {
    vi.mocked(purchases.storeOffers).mockRejectedValue(new Error('offline'))
    renderWithStore(<NativePro />)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Store subscriptions are unavailable. Please retry later.')
    expect(screen.getByRole('button', { name: 'Restore purchases' })).toBeVisible()
  })

  it('shows an error when purchasing fails', async () => {
    vi.mocked(purchases.storeOffers).mockResolvedValue([OFFER])
    vi.mocked(purchases.storePurchase).mockRejectedValue(new Error('declined'))
    renderWithStore(<NativePro />)

    fireEvent.click(await screen.findByRole('button', { name: 'Subscribe' }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Purchase or verification did not finish. If charged, sync or restore purchases instead of buying again.')
    expect(vi.mocked(purchases.storePurchase)).toHaveBeenCalledWith('test-token', OFFER)
  })
})

function renderNutrition(isPro: boolean) {
  const Screen = NutritionRef.current
  if (!Screen) throw new Error('Nutrition not loaded')
  const Loaded = Screen
  const initial = initialBase()
  function Harness() {
    const [state, setState] = useState<AppState>(initial)
    const [upgradeReason, setUpgradeReason] = useState<string>()
    const store = useMemo<Store>(() => makeStore(state, {
      update: (fn) => setState((prev) => fn(prev)),
      replace: (next) => setState(next),
      ai: { enabled: false, vision: false },
      isPro,
      showUpgrade: (reason) => setUpgradeReason(reason ?? ''),
    }), [state])
    return (
      <StoreContext.Provider value={store}>
        <MemoryRouter initialEntries={['/nutrition']}>
          <Loaded />
          {upgradeReason !== undefined && <UpgradeSheet reason={upgradeReason} onClose={() => setUpgradeReason(undefined)} />}
        </MemoryRouter>
      </StoreContext.Provider>
    )
  }
  return render(<Harness />)
}

describe('meal plan Pro gate', () => {
  it('shows the upgrade prompt instead of the plan for a free user', async () => {
    renderNutrition(false)
    fireEvent.click(await screen.findByRole('button', { name: 'Meal plan' }))

    const dialog = await screen.findByRole('dialog', { name: 'Unlock okifit Pro' })
    expect(within(dialog).getByText('Meal plans and shopping lists are part of Pro.')).toBeVisible()
    expect(within(dialog).queryByRole('button', { name: 'Create my 7-day plan' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Meal plan' })).not.toBeInTheDocument()
    expect(localStorage.getItem(MEALPLAN_STORAGE_KEY)).toBeNull()
  })

  it('shows the plan sheet for a Pro user', async () => {
    renderNutrition(true)
    fireEvent.click(await screen.findByRole('button', { name: 'Meal plan' }))

    const dialog = await screen.findByRole('dialog', { name: 'Meal plan' })
    expect(within(dialog).getByRole('button', { name: 'Create my 7-day plan' })).toBeVisible()
    expect(screen.queryByRole('dialog', { name: 'Unlock okifit Pro' })).not.toBeInTheDocument()
  })
})
