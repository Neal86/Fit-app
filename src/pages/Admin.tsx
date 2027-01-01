import { AdminOperations } from '../components/AdminOperations'
import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { AlertTriangle, Bot, CreditCard, Database, Download, Sparkles, Users } from 'lucide-react'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { api, API_BASE, formatPrice, type AdminStats } from '../lib/api'
import { PageHeader, SectionTitle, Stat } from '../components/ui'

const EVENT_LABEL: Record<string, string> = {
  app_open: 'App opens', signup: 'Sign-ups', onboarding_complete: 'Onboarding completed', workout_complete: 'Workouts completed', food_logged: 'Food entries',
  weight_logged: 'Weigh-ins', plan_regenerated: 'Plans regenerated', health_connected: 'Health connected', ai_plan: 'AI plans', ai_food: 'AI food estimates',
  ai_photo: 'AI photo estimates', ai_coach: 'AI coach messages', paywall_view: 'Paywall views', checkout_monthly: 'Monthly checkouts started', checkout_yearly: 'Yearly checkouts started',
  pro_checkout: 'Checkouts completed', barcode_hit: 'Barcode lookups found', barcode_miss: 'Barcode lookups not found', pro_subscribed: 'New subscriptions', pro_churned: 'Cancellations', client_error: 'App errors', server_error: 'Server errors', lang_zh: 'Switched to Chinese', lang_en: 'Switched to English', checkout_family: 'Family checkouts started', family_invite: 'Family members added', barcode_contrib: 'Barcodes added by users', review_open: 'Weekly reviews opened', insight_action: 'Coach card actions', checkin: 'Daily check-ins', light_session: 'Lighter sessions started', meal_saved: 'Meals saved', voice_used: 'Voice logging used', csv_export: 'CSV exports',
}

export default function Admin() {
  const { session, account } = useStore()
  const { t, locale } = useI18n()
  const [stats, setStats] = useState<AdminStats>()
  const [error, setError] = useState('')
  useEffect(() => {
    if (!session) return
    api.adminStats(session.token).then(setStats).catch((err: Error) => setError(err.message))
  }, [session])
  if (!session || (account && !account.admin)) return <Navigate to="/profile" replace />

  const totals = new Map<string, number>()
  stats?.events.forEach((e) => totals.set(e.name, (totals.get(e.name) ?? 0) + e.count))
  const download = async (name: string) => {
    const res = await fetch(`${API_BASE}/api/admin/backup/${name}`, { headers: { Authorization: `Bearer ${session.token}` } })
    if (!res.ok) throw new Error(`Backup download failed (${res.status})`)
    const url = URL.createObjectURL(await res.blob())
    const a = document.createElement('a'); a.href = url; a.download = name; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <section className="admin-page">
      <PageHeader eyebrow={t('Admin')} title={t('Usage & health')} subtitle={stats ? t('Server version {v} · AI {ai} · Email {mail}', { v: stats.version, ai: stats.ai ? t('on') : t('off'), mail: stats.mail ? t('on') : t('off') }) : undefined} />
      {error && <p className="form-note warn">{t(error)}</p>}
      {stats && <>
        <div className="stats-grid">
          <Stat icon={<Users />} label={t('Users')} value={String(stats.users.total)} hint={t('{n} verified', { n: stats.users.verified })} />
          <Stat icon={<Users />} label={t('Active today')} value={String(stats.users.active1d)} hint={t('{n} this week', { n: stats.users.active7d })} />
          <Stat icon={<Users />} label={t('New this week')} value={String(stats.users.new7d)} hint={t('{n} active in 30 days', { n: stats.users.active30d })} />
          <Stat icon={<Database />} label={t('Synced records')} value={stats.records.toLocaleString()} hint={stats.contributions ? t('{n} barcodes added by users', { n: stats.contributions }) : undefined} />
        </div>
        <div className="stats-grid">
          <Stat icon={<Sparkles />} label={t('Pro users')} value={String(stats.subscriptions.pro)} hint={t('{n} in trial', { n: stats.subscriptions.trialing })} />
          <Stat icon={<CreditCard />} label={t('Monthly revenue (est.)')} value={formatPrice({ currency: stats.subscriptions.prices.monthly.currency, amount: stats.subscriptions.monthly * stats.subscriptions.prices.monthly.amount + Math.round((stats.subscriptions.yearly * stats.subscriptions.prices.yearly.amount + (stats.family ?? 0) * (stats.subscriptions.prices.family?.amount ?? 0)) / 12) })} hint={t('{m} monthly · {y} yearly', { m: stats.subscriptions.monthly, y: stats.subscriptions.yearly }) + (stats.family ? ` · ${t('{n} family', { n: stats.family })}` : '')} />
          <Stat icon={<Users />} label={t('Canceling')} value={String(stats.subscriptions.canceling)} />
          {stats.aiSpend && <Stat icon={<Bot />} label={t('AI cost, last 30 days (est.)')} value={`$${stats.aiSpend.usd.toFixed(2)}${stats.aiSpend.unpriced ? '+' : ''}`}
            hint={t('{n} calls', { n: stats.aiSpend.calls.toLocaleString() }) + (stats.subscriptions.pro ? ` · ${t('${v} per Pro user', { v: (stats.aiSpend.usd / stats.subscriptions.pro).toFixed(2) })}` : '')} />}
          <Stat icon={<CreditCard />} label={t('Payments')} value={stats.billing ? t('on') : t('off')} hint={stats.billing ? 'Stripe' : t('Set STRIPE_* variables')} />
        </div>
        <div className="progress-layout">
          <div className="panel">
            <SectionTitle title={t('Last 30 days')} />
            <ul className="kv-list">{[...totals].sort((a, b) => b[1] - a[1]).map(([name, n]) => <li key={name}><span>{t(EVENT_LABEL[name] ?? name)}</span><strong>{n.toLocaleString()}</strong></li>)}</ul>
            {!totals.size && <p className="muted">{t('No activity yet.')}</p>}
          </div>
          <div className="panel">
            <SectionTitle title={t('Backups')} subtitle={t('Daily snapshots, last 14 kept on the server')} />
            <ul className="kv-list">{stats.backups.map((b) => <li key={b.name}><span>{b.name}</span><button className="secondary-button small" onClick={() => void download(b.name).catch((err: Error) => setError(err.message))}><Download size={14} />{(b.size / 1024).toFixed(0)} KB</button></li>)}</ul>
            <p className="form-note">{t('Download a copy regularly and keep it somewhere other than this server.')}</p>
          </div>
        </div>
        <div className="panel">
          <SectionTitle title={t('Recent app errors')} subtitle={t('{n} shown', { n: stats.errors.length })} />
          {stats.errors.length ? <ul className="error-list">{stats.errors.map((e, i) => <li key={i}>
            <AlertTriangle size={16} />
            <div><strong>{e.message}</strong><small>{new Date(e.ts).toLocaleString(locale)} · v{e.version ?? '?'} · {e.url ?? ''}</small>{e.stack && <details><summary>{t('Stack')}</summary><pre>{e.stack}</pre></details>}</div>
          </li>)}</ul> : <p className="muted">{t('No errors reported.')}</p>}
        </div>
        <AdminOperations token={session.token} stats={stats} />
      </>}
    </section>
  )
}
