// @vitest-environment jsdom
import { useMemo, useState, type ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { MemoryRouter } from 'react-router-dom'
import { AuthForm } from './components/AuthForm'
import AccountLink from './pages/AccountLink'
import DeleteAccount from './pages/DeleteAccount'
import { StoreContext, type Store } from './storeContext'
import { createInitialState } from './data'
import type { AppState } from './types'

vi.mock('./lib/api', () => ({
  api: {
    login: vi.fn(),
    forgot: vi.fn(),
    reset: vi.fn(),
    verify: vi.fn(),
    deleteAccount: vi.fn(),
  },
}))

import { api } from './lib/api'

const mockedApi = vi.mocked(api, true)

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
        <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
      </StoreContext.Provider>
    )
  }
  return render(<Harness />)
}

function fillAuth(email: string, password: string) {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } })
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: password } })
}

describe('AuthForm', () => {
  it('switches between register, login and forgot modes', () => {
    renderWithStore(<AuthForm />)

    expect(screen.getByRole('button', { name: 'Create account' })).toBeInTheDocument()
    expect(screen.getByLabelText(/^Password/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Already have an account? Sign in' }))
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }))
    expect(screen.getByRole('button', { name: 'Send reset link' })).toBeInTheDocument()
    expect(screen.queryByLabelText(/^Password/)).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Back to sign in' }))
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('disables submit while signIn is pending and calls onDone on success', async () => {
    let resolveSignIn!: () => void
    const pending = new Promise<void>((resolve) => {
      resolveSignIn = resolve
    })
    const signIn = vi.fn(() => pending)
    const onDone = vi.fn()
    renderWithStore(<AuthForm initialMode="login" onDone={onDone} />, { signIn })

    fillAuth('sam@example.com', 'supersecret')
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    const busy = await screen.findByRole('button', { name: 'Please wait…' })
    expect(busy).toBeDisabled()
    expect(signIn).toHaveBeenCalledWith('login', 'sam@example.com', 'supersecret')
    expect(onDone).not.toHaveBeenCalled()

    resolveSignIn()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled())
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('shows an error alert when signIn rejects with wrong password', async () => {
    const signIn = vi.fn().mockRejectedValue(new Error('Wrong email or password'))
    const onDone = vi.fn()
    renderWithStore(<AuthForm initialMode="login" onDone={onDone} />, { signIn })

    fillAuth('sam@example.com', 'wrongpassword')
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Wrong email or password')
    expect(onDone).not.toHaveBeenCalled()
  })

  it('shows an error and keeps the form when the network is offline / server fails', async () => {
    const onlineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    window.dispatchEvent(new Event('offline'))
    const signIn = vi.fn().mockRejectedValue(new Error('Could not reach the server. Check your connection.'))
    renderWithStore(<AuthForm initialMode="login" />, { signIn })

    fillAuth('sam@example.com', 'supersecret')
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server. Check your connection.')
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Password/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled()

    onlineSpy.mockRestore()
    window.dispatchEvent(new Event('online'))
  })

  it('shows the reset-link sent message when mail is enabled', async () => {
    mockedApi.forgot.mockResolvedValue({ ok: true, mail: true })
    renderWithStore(<AuthForm initialMode="login" />)

    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }))
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'sam@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }))

    expect(await screen.findByRole('status')).toHaveTextContent('reset link is on its way')
    expect(mockedApi.forgot).toHaveBeenCalledWith('sam@example.com', 'en')
  })

  it('shows the not-set-up message when mail is disabled', async () => {
    mockedApi.forgot.mockResolvedValue({ ok: true, mail: false })
    renderWithStore(<AuthForm initialMode="login" />)

    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }))
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'sam@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Email is not set up')
  })
})

describe('AccountLink verify', () => {
  it('verifies a token and shows the verified state with an action link', async () => {
    mockedApi.verify.mockResolvedValue({ ok: true })
    const refreshAccount = vi.fn().mockResolvedValue(undefined)
    renderWithStore(<AccountLink />, { refreshAccount })

    expect(screen.getByText('Verifying…')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Email verified' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open okifit' })).toHaveAttribute('href', '/')
    expect(mockedApi.verify).toHaveBeenCalledWith('')
    expect(refreshAccount).toHaveBeenCalled()
  })

  it('shows the invalid link error state when verify fails', async () => {
    mockedApi.verify.mockRejectedValue(new Error('This link has expired.'))
    renderWithStore(<AccountLink />)

    expect(await screen.findByRole('heading', { name: 'Link not valid' })).toBeInTheDocument()
    expect(screen.getByText('This link has expired.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open okifit' })).toBeInTheDocument()
  })
})

describe('AccountLink reset password', () => {
  it('shows an error when reset rejects', async () => {
    window.history.replaceState({}, '', '/reset-password?token=reset-token')
    mockedApi.reset.mockRejectedValue(new Error('Token expired'))
    renderWithStore(<AccountLink />, {}, '/reset-password?token=reset-token')

    expect(screen.getByRole('heading', { name: 'Choose a new password' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/^New password/), { target: { value: 'newpassword1' } })
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'newpassword1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save password' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Token expired')
    expect(mockedApi.reset).toHaveBeenCalledWith('reset-token', 'newpassword1')
  })

  it('adopts the session and notifies on reset success', async () => {
    window.history.replaceState({}, '', '/reset-password?token=reset-token')
    mockedApi.reset.mockResolvedValue({ token: 'new-token', email: 'sam@example.com', verified: true, admin: false })
    const adoptSession = vi.fn()
    const notify = vi.fn()
    renderWithStore(<AccountLink />, { adoptSession, notify }, '/reset-password?token=reset-token')

    fireEvent.change(screen.getByLabelText(/^New password/), { target: { value: 'newpassword1' } })
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'newpassword1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save password' }))

    await waitFor(() =>
      expect(adoptSession).toHaveBeenCalledWith({ token: 'new-token', email: 'sam@example.com' }),
    )
    expect(notify).toHaveBeenCalledWith('Password updated — you are signed in')
  })

  it('blocks mismatched passwords before calling the API', async () => {
    window.history.replaceState({}, '', '/reset-password?token=reset-token')
    renderWithStore(<AccountLink />, {}, '/reset-password?token=reset-token')

    fireEvent.change(screen.getByLabelText(/^New password/), { target: { value: 'newpassword1' } })
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'different12' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save password' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Passwords do not match.')
    expect(mockedApi.reset).not.toHaveBeenCalled()
  })
})

describe('DeleteAccount', () => {
  it('requires confirmation fields before deleting', async () => {
    const deleteAccount = vi.fn().mockResolvedValue(undefined)
    renderWithStore(<DeleteAccount />, { deleteAccount })

    fireEvent.click(screen.getByRole('button', { name: 'Delete permanently' }))
    expect(deleteAccount).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'Delete account' })).toBeInTheDocument()
  })

  it('shows an error alert if the delete API fails', async () => {
    const deleteAccount = vi.fn().mockRejectedValue(new Error('Wrong password'))
    renderWithStore(<DeleteAccount />, { deleteAccount })

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'sam@example.com' } })
    fireEvent.change(screen.getByLabelText('Confirm with your password'), { target: { value: 'supersecret' } })
    fireEvent.click(screen.getByRole('button', { name: 'Delete permanently' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong password')
    expect(deleteAccount).toHaveBeenCalledWith('supersecret')
    expect(screen.getByRole('button', { name: 'Delete permanently' })).toBeEnabled()
  })

  it('shows the confirmation text after deleting a signed-in account', async () => {
    const deleteAccount = vi.fn().mockResolvedValue(undefined)
    renderWithStore(<DeleteAccount />, { deleteAccount })

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'sam@example.com' } })
    fireEvent.change(screen.getByLabelText('Confirm with your password'), { target: { value: 'supersecret' } })
    fireEvent.click(screen.getByRole('button', { name: 'Delete permanently' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Account and cloud data deleted')
    expect(deleteAccount).toHaveBeenCalledWith('supersecret')
  })

  it('deletes a signed-out account through the API and shows confirmation', async () => {
    mockedApi.login.mockResolvedValue({ token: 'login-token', email: 'other@example.com', verified: true, admin: false })
    mockedApi.deleteAccount.mockResolvedValue({ ok: true })
    renderWithStore(<DeleteAccount />, { session: undefined })

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'other@example.com' } })
    fireEvent.change(screen.getByLabelText('Confirm with your password'), { target: { value: 'supersecret' } })
    fireEvent.click(screen.getByRole('button', { name: 'Delete permanently' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Account and cloud data deleted')
    expect(mockedApi.login).toHaveBeenCalledWith('other@example.com', 'supersecret')
    expect(mockedApi.deleteAccount).toHaveBeenCalledWith('login-token', 'supersecret')
  })
})
