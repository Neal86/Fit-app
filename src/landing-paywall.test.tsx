// @vitest-environment jsdom
import { useMemo, useState, type ReactElement } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { MemoryRouter } from 'react-router-dom'
import Pro from './pages/Pro'
import Landing from './pages/Landing'
import { StoreContext, type Store } from './storeContext'
import { createInitialState } from './data'
import type { BillingConfig } from './lib/api'
import type { AppState } from './types'

afterEach(() => cleanup())

const BILLING: BillingConfig = {
  enabled: true,
  family: true,
  familySize: 4,
  prices: {
    monthly: { amount: 999, currency: 'usd' },
    yearly: { amount: 5999, currency: 'usd' },
    family: { amount: 8999, currency: 'usd' },
  },
  trialDays: 0,
  freeAiWeekly: 5,
}

function renderWithStore(ui: ReactElement, overrides: Partial<Store> = {}, language: 'en' | 'zh' = 'en') {
  const base = createInitialState()
  const initial: AppState = {
    ...base,
    profile: { ...base.profile, name: 'Sam', onboardingComplete: true },
    preferences: { ...base.preferences, language },
  }
  function Harness() {
    const [state, setState] = useState<AppState>(initial)
    const store = useMemo<Store>(() => ({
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
    }), [state])
    return (
      <StoreContext.Provider value={store}>
        <MemoryRouter>{ui}</MemoryRouter>
      </StoreContext.Provider>
    )
  }
  return render(<Harness />)
}

function expectTrustRow() {
  const trust = screen.getByRole('list', { name: 'Why you can subscribe with confidence' })
  expect(within(trust).getByText('Cancel anytime')).toBeInTheDocument()
  expect(within(trust).getByText('Secure payment by Stripe')).toBeInTheDocument()
  expect(within(trust).getByText('Fair-use AI on Pro')).toBeInTheDocument()
  return trust
}

describe('landing header', () => {
  it('shows the logo, Sign in and primary CTA together with one working language toggle', () => {
    renderWithStore(<Landing />)

    const header = screen.getByRole('banner')
    expect(within(header).getByRole('link', { name: 'OkiFit home' })).toBeInTheDocument()
    expect(within(header).getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
    expect(within(header).getByRole('link', { name: 'Start free' })).toHaveAttribute('href', '/start')

    fireEvent.click(within(header).getByRole('button', { name: /Switch to Spanish/ }))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/IA/)
    const toggle = within(header).getByRole('button', { name: /chino/i })
    fireEvent.click(toggle)
    expect(within(header).getByRole('button', { name: /切换到英文/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('你的训练与饮食 AI 教练，一个计划全搞定。')
  })
})

describe('paywall plans', () => {
  it('shows three plan radios with yearly selected, a best-value badge and a sticky CTA price', () => {
    renderWithStore(<Pro />, { billing: BILLING })

    const group = screen.getByRole('radiogroup', { name: 'Billing period' })
    const radios = within(group).getAllByRole('radio')
    expect(radios).toHaveLength(3)

    const yearly = within(group).getByRole('radio', { name: /Yearly/ })
    const monthly = within(group).getByRole('radio', { name: /Monthly/ })
    const family = within(group).getByRole('radio', { name: /Family/ })
    expect(yearly).toHaveAttribute('aria-checked', 'true')
    expect(monthly).toHaveAttribute('aria-checked', 'false')
    expect(family).toHaveAttribute('aria-checked', 'false')

    expect(within(yearly).getByText('Best value')).toBeInTheDocument()
    expect(within(yearly).getByText('Save 50%')).toBeInTheDocument()
    expect(within(yearly).getByText('$5.00')).toBeInTheDocument()
    expect(within(yearly).getByText('$59.99 billed yearly')).toBeInTheDocument()
    expect(within(monthly).getByText('$9.99')).toBeInTheDocument()
    expect(within(family).getByText('Up to 4 people')).toBeInTheDocument()
    expect(within(family).getByText('$89.99 billed yearly')).toBeInTheDocument()

    for (const radio of radios) expect(within(radio).getAllByText(/AI coaching|meal logging|billing|price|person|Invite|Everything/).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Subscribe for $59.99' })).toBeInTheDocument()

    fireEvent.click(monthly)
    expect(monthly).toHaveAttribute('aria-checked', 'true')
    expect(yearly).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('button', { name: 'Subscribe for $9.99' })).toBeInTheDocument()

    fireEvent.click(family)
    expect(family).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('button', { name: 'Subscribe for $89.99' })).toBeInTheDocument()
  })

  it('keeps the selected price visible in the CTA while a free trial is available', () => {
    renderWithStore(<Pro />, { billing: { ...BILLING, trialDays: 7 } })

    const cta = screen.getByRole('button', { name: /Start 7-day free trial/ })
    expect(cta).toHaveTextContent('then $59.99/year')
    expect(screen.getByRole('radio', { name: /Yearly/ })).toHaveAttribute('aria-checked', 'true')
  })

  it('places plans and the trust row before the long feature lists', () => {
    renderWithStore(<Pro />, { billing: BILLING })

    const plans = screen.getByRole('heading', { name: 'Choose your plan' })
    const benefits = screen.getByRole('heading', { name: 'Everything Pro adds' })
    expect(plans.compareDocumentPosition(benefits) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expectTrustRow()
  })
})

describe('trust row and zh copy', () => {
  it('renders the compact trust row on the landing page and paywall', () => {
    renderWithStore(<Landing />)
    expectTrustRow()

    cleanup()
    renderWithStore(<Pro />, { billing: BILLING })
    expectTrustRow()
  })

  it('translates new paywall and trust copy into Chinese', () => {
    renderWithStore(<Pro />, { billing: BILLING }, 'zh')

    expect(screen.getByRole('heading', { level: 1, name: '选择 Pro，更快达成目标' })).toBeInTheDocument()
    const trust = screen.getByRole('list', { name: '为什么你可以放心订阅' })
    expect(within(trust).getByText('可随时取消')).toBeInTheDocument()
    expect(within(trust).getByText('Stripe 安全支付')).toBeInTheDocument()
    expect(within(trust).getByText('Pro AI 合理使用')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '订阅 $59.99' })).toBeInTheDocument()
  })
})
