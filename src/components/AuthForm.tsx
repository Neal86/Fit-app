import { useState } from 'react'
import { useStore } from '../storeContext'

export function AuthForm({ initialMode = 'register', onDone }: { initialMode?: 'login' | 'register'; onDone?: () => void }) {
  const { signIn } = useStore()
  const [mode, setMode] = useState(initialMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await signIn(mode, email.trim(), password)
      onDone?.()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="form auth-form" onSubmit={submit}>
      <label className="span-2">Email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="span-2">Password<input type="password" required minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
        {mode === 'register' && <small>At least 8 characters.</small>}
      </label>
      {error && <p className="form-note warn span-2" role="alert">{error}</p>}
      <button className="primary-button wide" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
      <button type="button" className="link-button span-2" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError('') }}>
        {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}
      </button>
      <p className="form-note span-2">An account backs up your data and syncs it across devices. It also unlocks the AI coach.</p>
    </form>
  )
}
