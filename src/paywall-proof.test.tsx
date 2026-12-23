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

function renderWithStore(ui: ReactElement, overrides: Partial<Store> = {}) {
  const base = createInitialState()
  const initial: AppState = {
    ...base,
    profile: { ...base.profile, name: 'Sam', onboardingComplete: true },
    preferences: { ...base.preferences, language: 'en' },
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
    }), [state, overrides])
    return (
      <StoreContext.Provider value={store}>
        <MemoryRouter>{ui}</MemoryRouter>
      </StoreContext.Provider>
    )
  }
  return render(<Harness />)
}

describe('paywall', () => {
  it('preselects the yearly plan with the best-value badge and per-month price', () => {
    renderWithStore(<Pro />, { billing: BILLING })

    const group = screen.getByRole('radiogroup', { name: 'Billing period' })
    const yearly = within(group).getByRole('radio', { name: /Yearly/ })
    const monthly = within(group).getByRole('radio', { name: /Monthly/ })
    const family = within(group).getByRole('radio', { name: /Family/ })

    expect(yearly).toHaveAttribute('aria-checked', 'true')
    expect(yearly).toHaveAttribute('tabindex', '0')
    expect(yearly).toHaveClass('is-selected')
    expect(monthly).toHaveAttribute('aria-checked', 'false')
    expect(monthly).toHaveAttribute('tabindex', '-1')
    expect(family).toHaveAttribute('aria-checked', 'false')

    expect(within(yearly).getByText('Best value')).toBeInTheDocument()
    expect(within(yearly).getByText('Save 50%')).toBeInTheDocument()
    expect(within(yearly).getByText(/\$5\.00/)).toBeInTheDocument()
    expect(within(yearly).getByText('$59.99 billed yearly')).toBeInTheDocument()
    expect(yearly.querySelector('.pp-plan-check svg')).not.toBeNull()
    expect(monthly.querySelector('.pp-plan-check svg')).toBeNull()
  })

  it('switches plans with arrow, Home and End keys and updates the CTA', () => {
    renderWithStore(<Pro />, { billing: BILLING })

    const yearly = screen.getByRole('radio', { name: /Yearly/ })
    yearly.focus()
    expect(yearly).toHaveFocus()

    fireEvent.keyDown(yearly, { key: 'ArrowRight' })
    const monthly = screen.getByRole('radio', { name: /Monthly/ })
    expect(monthly).toHaveAttribute('aria-checked', 'true')
    expect(yearly).toHaveAttribute('aria-checked', 'false')
    expect(monthly).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Subscribe for $9.99' })).toBeInTheDocument()

    fireEvent.keyDown(monthly, { key: 'ArrowDown' })
    const family = screen.getByRole('radio', { name: /Family/ })
    expect(family).toHaveAttribute('aria-checked', 'true')
    expect(family).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Subscribe for $89.99' })).toBeInTheDocument()

    fireEvent.keyDown(family, { key: 'Home' })
    expect(screen.getByRole('radio', { name: /Yearly/ })).toHaveAttribute('aria-checked', 'true')

    fireEvent.keyDown(screen.getByRole('radio', { name: /Yearly/ }), { key: 'End' })
    expect(screen.getByRole('radio', { name: /Family/ })).toHaveAttribute('aria-checked', 'true')

    fireEvent.keyDown(screen.getByRole('radio', { name: /Family/ }), { key: 'ArrowLeft' })
    expect(screen.getByRole('radio', { name: /Monthly/ })).toHaveAttribute('aria-checked', 'true')
  })

  it('renders the Free vs Pro comparison table with accessible marks', () => {
    renderWithStore(<Pro />, { billing: BILLING })

    const table = screen.getByRole('table', { name: 'Free vs Pro comparison' })
    expect(within(table).getByRole('columnheader', { name: 'Free' })).toBeInTheDocument()
    expect(within(table).getByRole('columnheader', { name: 'Pro' })).toBeInTheDocument()

    const coachRow = within(table).getByRole('rowheader', { name: 'AI coach chat' }).closest('tr')!
    expect(within(coachRow).getByText('5 / week')).toBeInTheDocument()
    expect(within(coachRow).getByText('Unlimited*')).toBeInTheDocument()

    const familyRow = within(table).getByRole('rowheader', { name: 'Family sharing' }).closest('tr')!
    expect(within(familyRow).getByText('Not included')).toBeInTheDocument()
    expect(within(familyRow).getByText('Included')).toBeInTheDocument()
    expect(within(table).getByRole('rowheader', { name: 'Progress insights' })).toBeInTheDocument()
    expect(within(table).getAllByText('Included').length).toBeGreaterThan(0)
    expect(within(table).getAllByText('Not included').length).toBeGreaterThan(0)
  })
})

describe('landing FAQ accordion', () => {
  it('toggles disclosure buttons with aria-expanded and hides closed answers', () => {
    renderWithStore(<Landing />, { billing: BILLING })

    const priceQ = screen.getByRole('button', { name: 'How much does Pro cost?' })
    const panelId = priceQ.getAttribute('aria-controls')
    expect(panelId).toBeTruthy()
    const pricePanel = document.getElementById(panelId!)!
    expect(priceQ).toHaveAttribute('aria-expanded', 'false')
    expect(pricePanel).toHaveAttribute('hidden')
    expect(pricePanel).not.toBeVisible()

    fireEvent.click(priceQ)
    expect(priceQ).toHaveAttribute('aria-expanded', 'true')
    expect(pricePanel).not.toHaveAttribute('hidden')
    expect(pricePanel).toBeVisible()
    expect(within(pricePanel).getByText(/\$9\.99 per month/)).toBeInTheDocument()

    const devicesQ = screen.getByRole('button', { name: 'Which devices can I use?' })
    fireEvent.click(devicesQ)
    expect(devicesQ).toHaveAttribute('aria-expanded', 'true')
    expect(priceQ).toHaveAttribute('aria-expanded', 'false')
    expect(pricePanel).toHaveAttribute('hidden')
    expect(screen.getByText(/modern web browser/)).toBeVisible()

    fireEvent.click(devicesQ)
    expect(devicesQ).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText(/modern web browser/)).not.toBeVisible()
  })
})
