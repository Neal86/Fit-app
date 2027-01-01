// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
import App from './App'
import { StoreProvider } from './store'
import { createInitialState } from './data'
import { STORAGE_KEY } from './lib/storage'

const originalFetch = globalThis.fetch

beforeAll(() => {
  globalThis.fetch = vi.fn((input: unknown) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : String((input as { url?: string }).url ?? '')
    const body = url.includes('/api/ai/status') ? { enabled: false, vision: false } : {}
    return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(JSON.stringify(body)) })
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

function seed(onboardingComplete: boolean, language: 'en' | 'zh' | 'auto' = 'en') {
  const state = createInitialState()
  state.profile = { ...state.profile, name: onboardingComplete ? 'Sam' : '', onboardingComplete }
  state.preferences = { ...state.preferences, language }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function renderApp(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <StoreProvider>
        <App />
      </StoreProvider>
    </MemoryRouter>,
  )
}

describe('public landing page', () => {
  it('renders the value-first landing page for a new web visitor at /', () => {
    seed(false)
    renderApp('/')

    expect(screen.getByRole('heading', { level: 1, name: 'Your AI coach for training and food, in one plan.' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: 'Your goal' })).not.toBeInTheDocument()

    const primary = screen.getByRole('link', { name: /Build my free plan/ })
    expect(primary).toHaveAttribute('href', '/start')
    for (const name of ['Start free', 'Choose Pro', 'Choose Family']) {
      for (const link of screen.getAllByRole('link', { name })) expect(link).toHaveAttribute('href', '/start')
    }

    expect(screen.getAllByText('Example').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByRole('img', { name: /Example weight trend: 78.0 kg down to 73.8 kg over 8 weeks/ })).toBeInTheDocument()
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByText('-4.2 kg in 8 weeks')).toBeInTheDocument()

    expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacypolicy.html')
    expect(screen.getByRole('link', { name: 'Delete account' })).toHaveAttribute('href', '/delete-account')
    expect(screen.getByRole('link', { name: 'support@okimonkey.com' })).toHaveAttribute('href', 'mailto:support@okimonkey.com')
  })

  it('routes the primary CTA to the existing onboarding flow at /start', async () => {
    seed(false)
    renderApp('/')

    fireEvent.click(screen.getByRole('link', { name: /Build my free plan/ }))

    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Your goal' })).toBeInTheDocument())
    expect(screen.queryByRole('heading', { name: /Your AI coach for training and food/ })).not.toBeInTheDocument()
  })

  it('opens the existing sign-in dialog from the landing page', () => {
    seed(false)
    renderApp('/')

    fireEvent.click(screen.getAllByRole('button', { name: 'Sign in' })[0])

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('heading', { level: 2, name: 'Sign in' })).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Email')).toBeInTheDocument()
    expect(within(dialog).getByLabelText(/Password/)).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /Forgot password/ })).toBeInTheDocument()
  })

  it('renders onboarding at /start instead of the landing page', () => {
    seed(false)
    renderApp('/start')

    expect(screen.getByRole('heading', { level: 1, name: 'Your goal' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Your AI coach for training and food/ })).not.toBeInTheDocument()
  })

  it('keeps onboarding for ?start=1 and challenge invites on /', () => {
    seed(false)
    sessionStorage.setItem('oki-challenge-invite', 'a'.repeat(32))
    const first = renderApp('/')
    expect(screen.getByRole('heading', { level: 1, name: 'Your goal' })).toBeInTheDocument()
    first.unmount()

    sessionStorage.clear()
    renderApp('/?start=1')
    expect(screen.getByRole('heading', { level: 1, name: 'Your goal' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Your AI coach for training and food/ })).not.toBeInTheDocument()
  })

  it('shows the dashboard, never the landing page, once onboarding is complete', () => {
    seed(true)
    renderApp('/')

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Sam/)
    expect(screen.queryByRole('heading', { name: /Your AI coach for training and food/ })).not.toBeInTheDocument()
  })

  it('renders Chinese translations and switches language from the header', async () => {
    seed(false, 'zh')
    renderApp('/')

    expect(screen.getByRole('heading', { level: 1, name: '你的训练与饮食 AI 教练，一个计划全搞定。' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /生成我的免费计划/ })).toBeInTheDocument()
    expect(screen.getAllByText('示例').length).toBeGreaterThanOrEqual(2)
    await waitFor(() => expect(document.documentElement.lang).toBe('zh-CN'))

    cleanup()
    seed(false, 'en')
    renderApp('/')
    expect(screen.getByRole('heading', { level: 1, name: 'Your AI coach for training and food, in one plan.' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Switch to Spanish/ }))
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}').preferences.language).toBe('es')
    fireEvent.click(screen.getByRole('button', { name: /chino/i }))
    expect(screen.getByRole('heading', { level: 1, name: '你的训练与饮食 AI 教练，一个计划全搞定。' })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}').preferences.language).toBe('zh')
  })
})
