import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '../i18n'
import { api } from '../lib/api'
import { detachDeletedAccount } from '../lib/accountScope'
import { useStore } from '../storeContext'

export default function DeleteAccount() {
  const { t } = useI18n()
  const { session, deleteAccount } = useStore()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [deleted, setDeleted] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim().toLowerCase()
    const password = String(form.get('password') ?? '')
    setBusy(true)
    setError('')
    try {
      if (session?.email.toLowerCase() === email) {
        await deleteAccount(password)
      } else {
        const { token } = await api.login(email, password)
        await api.deleteAccount(token, password)
        detachDeletedAccount(localStorage, email)
      }
      setDeleted(true)
    } catch (err) {
      setError(t((err as Error).message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="onboarding">
      <div className="onboarding-card narrow">
        <div className="brand onboarding-brand">okifit</div>
        <h1>{t('Delete account')}</h1>
        {deleted ? (
          <p role="status">{t('Account and cloud data deleted')}</p>
        ) : (
          <>
            <p>{t('This deletes your account and live cloud fitness data. Disconnected payment records and time-limited backups may remain. Local data and exported files are not automatically erased; export or clear them yourself.')}</p>
            <form className="form auth-form" onSubmit={submit}>
              <label>{t('Email')}<input name="email" type="email" autoComplete="username" required /></label>
              <label>{t('Confirm with your password')}<input name="password" type="password" autoComplete="current-password" required /></label>
              {error && <p className="form-note warn" role="alert">{error}</p>}
              <button className="primary-button danger-fill wide" disabled={busy}>{busy ? t('Please wait…') : t('Delete permanently')}</button>
            </form>
          </>
        )}
        <Link to="/">{t('Open okifit')}</Link>
      </div>
    </main>
  )
}
