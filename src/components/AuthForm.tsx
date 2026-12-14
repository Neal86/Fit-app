import { useState } from 'react'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { api } from '../lib/api'

export function AuthForm({ initialMode = 'register', onDone }: { initialMode?: 'login' | 'register'; onDone?: () => void }) {
  const { signIn } = useStore()
  const { t, lang } = useI18n()
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setInfo('')
    setBusy(true)
    try {
      if (mode === 'forgot') {
        const res = await api.forgot(email.trim(), lang)
        setInfo(res.mail ? t('If an account exists for this email, a reset link is on its way. Check your inbox and spam folder.') : t('Email is not set up on this server yet, so reset links cannot be sent. Contact support.'))
      } else {
        await signIn(mode, email.trim(), password)
        onDone?.()
      }
    } catch (err) {
      setError(t((err as Error).message))
    } finally {
      setBusy(false)
    }
  }

  const switchTo = (m: typeof mode) => { setMode(m); setError(''); setInfo('') }

  return (
    <form className="form auth-form" onSubmit={submit}>
      <label className="span-2">{t('Email')}<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      {mode !== 'forgot' && <label className="span-2">{t('Password')}<input type="password" required minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
        {mode === 'register' && <small>{t('At least 8 characters.')}</small>}
      </label>}
      {mode !== 'forgot' && <p className="form-note span-2">
        {lang === 'zh' ? '登录或注册后，个人资料、训练、体重、饮食和教练对话会同步到云端。' : 'Signing in or creating an account syncs your profile, workouts, weight, meals and coach chats to the cloud.'}
        {' '}<a href="/privacypolicy.html" target="_blank" rel="noreferrer">{t('Privacy')}</a>
        {' · '}<a href="/terms.html" target="_blank" rel="noreferrer">{t('Terms')}</a>
      </p>}
      {error && <p className="form-note warn span-2" role="alert">{error}</p>}
      {info && <p className="form-note ok span-2" role="status">{info}</p>}
      <button className="primary-button wide" disabled={busy}>{busy ? t('Please wait…') : mode === 'login' ? t('Sign in') : mode === 'register' ? t('Create account') : t('Send reset link')}</button>
      <div className="auth-links span-2">
        {mode === 'login' && <button type="button" className="link-button" onClick={() => switchTo('forgot')}>{t('Forgot password?')}</button>}
        <button type="button" className="link-button" onClick={() => switchTo(mode === 'register' ? 'login' : 'register')}>
          {mode === 'register' ? t('Already have an account? Sign in') : t('New here? Create an account')}
        </button>
        {mode === 'forgot' && <button type="button" className="link-button" onClick={() => switchTo('login')}>{t('Back to sign in')}</button>}
      </div>
    </form>
  )
}
