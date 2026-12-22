import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Activity, CheckCircle2, XCircle } from 'lucide-react'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { api } from '../lib/api'

/** Landing page for links in emails: /reset-password and /verify-email. */
export default function AccountLink() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const isReset = location.pathname === '/reset-password'
  return (
    <main className="onboarding">
      <div className="onboarding-card narrow">
        <div className="brand onboarding-brand"><span className="brand-mark"><Activity /></span><span>okifit</span></div>
        {isReset ? <ResetForm token={token} /> : <VerifyResult token={token} />}
      </div>
    </main>
  )
}

function ResetForm({ token }: { token: string }) {
  const { adoptSession, notify } = useStore()
  const { t } = useI18n()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirm) { setError(t('Passwords do not match.')); return }
    setBusy(true); setError('')
    try {
      const res = await api.reset(token, password)
      await adoptSession({ token: res.token, email: res.email, accountId: res.id })
      notify(t('Password updated — you are signed in'))
      navigate('/', { replace: true })
    } catch (err) { setError(t((err as Error).message)) } finally { setBusy(false) }
  }
  return <>
    <h1>{t('Choose a new password')}</h1>
    <p>{t('You will be signed in on this device. Other devices are signed out.')}</p>
    <form className="form auth-form" onSubmit={submit}>
      <label>{t('New password')}<input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /><small>{t('At least 8 characters.')}</small></label>
      <label>{t('Confirm password')}<input type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>
      {error && <p className="form-note warn" role="alert">{error}</p>}
      <button className="primary-button wide" disabled={busy || !token}>{busy ? t('Please wait…') : t('Save password')}</button>
    </form>
  </>
}

function VerifyResult({ token }: { token: string }) {
  const { refreshAccount } = useStore()
  const { t } = useI18n()
  const [status, setStatus] = useState<'working' | 'ok' | 'error'>('working')
  const [error, setError] = useState('')
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    api.verify(token).then(() => { setStatus('ok'); void refreshAccount() }).catch((err: Error) => { setStatus('error'); setError(err.message) })
  }, [token, refreshAccount])
  return <div className="result-block">
    {status === 'working' && <p>{t('Verifying…')}</p>}
    {status === 'ok' && <><CheckCircle2 className="ok" size={40} /><h1>{t('Email verified')}</h1><p>{t('The AI coach is now unlocked.')}</p></>}
    {status === 'error' && <><XCircle className="bad" size={40} /><h1>{t('Link not valid')}</h1><p>{t(error)}</p></>}
    {status !== 'working' && <Link className="primary-button" to="/">{t('Open okifit')}</Link>}
  </div>
}
