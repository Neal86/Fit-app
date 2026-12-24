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

function seed() {
  const state = createInitialState()
  state.profile = { ...state.profile, name: 'Sam', onboardingComplete: true }
  state.preferences = { ...state.preferences, language: 'en' }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function renderProfile() {
  return render(
    <MemoryRouter initialEntries={['/profile']}>
      <StoreProvider>
        <App />
      </StoreProvider>
    </MemoryRouter>,
  )
}

describe('Settings / Profile visual lane', () => {
  it('renders the profile route inside the settings-r7 wrapper with all key controls', async () => {
    seed()
    renderProfile()

    const heading = await screen.findByRole('heading', { level: 1, name: 'Profile & settings' })
    const wrapper = heading.closest('.settings-r7')
    expect(wrapper).not.toBeNull()
    expect(wrapper?.tagName).toBe('DIV')
    expect(wrapper?.querySelector('section')).not.toBeNull()
    expect(wrapper?.querySelector('.profile-layout .form')).not.toBeNull()
    expect(wrapper?.querySelector('.settings-grid')).not.toBeNull()

    expect(screen.getByRole('button', { name: 'Save profile' })).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Sam')
    expect(screen.getByRole('radio', { name: 'kg / cm' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByLabelText('Goal')).toBeInTheDocument()
    expect(screen.getByLabelText('Birth year')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /Eat more on training days/ })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /GLP-1/ })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Reduce motion' })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Sound when rest ends' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'English' })).toBeInTheDocument()

    for (const name of ['Account & sync', 'Subscription', 'Preferences', 'Health data', 'Your data']) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument()
    }
    for (const name of ['Export backup', 'Import backup', 'Reset app']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    }
    expect(screen.getByRole('link', { name: 'Install web app' })).toBeInTheDocument()
    const legal = document.querySelector('.legal-links')
    expect(legal).not.toBeNull()
    expect(within(legal as HTMLElement).getByRole('link', { name: 'Terms' })).toBeInTheDocument()
    expect(within(legal as HTMLElement).getByRole('link', { name: 'Privacy' })).toBeInTheDocument()
  })

  it('still saves the profile form after the visual wrapper is applied', async () => {
    seed()
    renderProfile()

    const name = await screen.findByLabelText('Name')
    fireEvent.change(name, { target: { value: 'Alex' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }))

    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as { profile?: { name?: string } }
      expect(saved.profile?.name).toBe('Alex')
    })
  })
})
