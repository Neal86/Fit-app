import { confirmAiRequest } from '../lib/aiConsent'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bot, ChevronLeft, ChevronRight, Dumbbell, Lock, RefreshCw, Sparkles, Trophy, Zap } from 'lucide-react'
import { useStore, uid } from '../storeContext'
import { useI18n } from '../i18n'
import { PageHeader, Ring, SectionTitle } from '../components/ui'
import { AiQuota } from '../components/AiQuota'
import { renderText } from '../components/RichText'
import { reviewContext, weekReview } from '../lib/coach'
import { coachContext } from '../lib/progress'
import { addDays, localDate, parseLocal, shortDate, startOfWeek } from '../lib/dates'
import { api } from '../lib/api'
import { isQuotaError } from '../lib/pro'
import { track } from '../lib/telemetry'
import { fmtWeight, fmtWeightDelta } from '../lib/units'
import type { ChatMessage } from '../types'

/** Weekly review: training, food and weight in one place, plus what changes next week. */
export default function Review() {
  const { state, update, session, ai, isPro, showUpgrade, refreshAccount, notify } = useStore()
  const { t, tm, locale, lang } = useI18n()
  const thisWeek = localDate(startOfWeek(new Date()))
  // Early in the week, the review people want is last week's.
  const [week, setWeek] = useState(() => (new Date().getDay() === 1 ? addDays(thisWeek, -7) : thisWeek))
  const r = useMemo(() => weekReview(state, week), [state, week])
  const [take, setTake] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const unit = state.profile.unit

  useEffect(() => { track('review_open') }, [])
  // Opening the review clears its reminder card.
  useEffect(() => {
    const id = `review:${week}`
    if (!(state.preferences.dismissedInsights ?? []).includes(id)) update((s) => ({ ...s, preferences: { ...s.preferences, dismissedInsights: [...(s.preferences.dismissedInsights ?? []), id].slice(-60) } }))
  }, [week, state.preferences.dismissedInsights, update])
  useEffect(() => { setTake(undefined); setError('') }, [week])

  const volumeChange = r.prevVolume > 0 ? Math.round(((r.volume - r.prevVolume) / r.prevVolume) * 100) : undefined
  const weightChange = r.weightAvg !== undefined && r.prevWeightAvg !== undefined ? Math.round((r.weightAvg - r.prevWeightAvg) * 10) / 10 : undefined
  const maxKcal = Math.max(...r.days.map((d) => Math.max(d.eaten.kcal, d.target)), 1)

  const apply = () => {
    if (!r.adjustment) return
    if (!isPro) { showUpgrade(t('Pro adjusts your calories to your real weight trend.')); return }
    const delta = r.adjustment.kcal
    update((s) => ({ ...s, profile: { ...s.profile, calorieAdjustment: s.profile.calorieAdjustment + delta } }))
    notify(t(delta > 0 ? 'Daily target raised by {n} kcal' : 'Daily target lowered by {n} kcal', { n: Math.abs(delta) }))
  }

  const askCoach = async () => {
    if (!session) return
    if (!confirmAiRequest(lang, 'review')) return
    setBusy(true); setError('')
    const prompt = t('Write my weekly review for the week of {date}: what went well, what to fix, and the one thing to focus on next week.', { date: shortDate(week) })
    try {
      const res = await api.aiCoach(session.token, { ...coachContext(state), review: reviewContext(r) }, [{ role: 'user', content: prompt }])
      setTake(res.reply)
      const now = new Date().toISOString()
      const msgs: ChatMessage[] = [{ id: uid(), role: 'user', content: prompt, createdAt: now }, { id: uid(), role: 'assistant', content: res.reply, createdAt: now }]
      update((s) => ({ ...s, coachChat: [...s.coachChat, ...msgs].slice(-80) }))
    } catch (err) { if (isQuotaError(err)) showUpgrade(t((err as Error).message)); else setError(t((err as Error).message)) } finally { setBusy(false); void refreshAccount() }
  }

  const stat = (label: string, value: string, hint?: string, good?: boolean) => (
    <div className="review-stat"><span>{t(label)}</span><strong>{value}</strong>{hint && <small className={good === undefined ? '' : good ? 'good' : 'bad'}>{hint}</small>}</div>
  )

  return (
    <section className="review-page">
      <PageHeader eyebrow={t('Weekly review')} title={t('Week of {date}', { date: shortDate(week) })} subtitle={t('Training, food and weight together, and what to change next.')}
        action={<div className="date-nav">
          <button className="icon-button" aria-label={t('Previous week')} onClick={() => setWeek(addDays(week, -7))}><ChevronLeft /></button>
          <button className="date-label" onClick={() => setWeek(thisWeek)}>{week === thisWeek ? t('This week') : t('Week')}</button>
          <button className="icon-button" aria-label={t('Next week')} disabled={week >= thisWeek} onClick={() => setWeek(addDays(week, 7))}><ChevronRight /></button>
        </div>} />

      <div className="panel review-hero">
        <Ring value={r.score} max={100} label={t('week score')} sub={`${r.score}/100`} size={128} />
        <div className="review-stats">
          {stat('Workouts', `${r.sessions}/${r.target}`, t('{n} min', { n: r.minutes }), r.sessions >= r.target)}
          {stat('Volume', `${Math.round(r.volume).toLocaleString()} kg`, volumeChange !== undefined ? t('{n}% vs last week', { n: `${volumeChange > 0 ? '+' : ''}${volumeChange}` }) : undefined, volumeChange !== undefined ? volumeChange >= 0 : undefined)}
          {stat('Food logged', t('{n}/7 days', { n: r.daysLogged }), r.daysLogged ? t('{n} days on target', { n: r.onTarget }) : undefined, r.daysLogged >= 5)}
          {stat('Protein', r.avgProtein !== undefined ? `${r.avgProtein} g` : '—', r.daysLogged ? t('target hit {n} days', { n: r.proteinHit }) : undefined, r.daysLogged ? r.proteinHit >= r.daysLogged / 2 : undefined)}
          {stat('Weight', r.weightAvg !== undefined ? fmtWeight(r.weightAvg, unit) : '—', weightChange !== undefined ? t('{v} vs last week', { v: fmtWeightDelta(weightChange, unit) }) : undefined)}
          {stat('Records', String(r.prs), r.prs ? t('new personal bests') : undefined, r.prs > 0)}
        </div>
      </div>

      <div className="panel">
        <SectionTitle title={t('Day by day')} subtitle={t('Bars: calories eaten. Line: that day\'s target, higher on training days.')} />
        <div className="review-days">
          {r.days.map((d) => {
            const pct = (d.eaten.kcal / maxKcal) * 100
            const target = (d.target / maxKcal) * 100
            const off = d.logged && Math.abs(d.eaten.kcal - d.target) > d.target * 0.1
            return (
              <div key={d.date} className="review-day">
                <div className="review-bar"><i style={{ height: `${pct}%` }} className={!d.logged ? 'empty' : off ? 'off' : 'ok'} /><b style={{ bottom: `${target}%` }} /></div>
                <span className={d.trained ? 'trained' : ''}>{d.trained ? <Dumbbell size={13} /> : parseLocal(d.date).toLocaleDateString(locale, { weekday: 'narrow' })}</span>
                <small>{d.logged ? d.eaten.kcal : '–'}</small>
              </div>
            )
          })}
        </div>
      </div>

      <div className="panel">
        <SectionTitle title={t('Next week')} subtitle={t('What changes, and why')} />
        <ul className="next-list">{r.next.map((m, i) => <li key={i}>{tm(m)}</li>)}</ul>
        {r.adjustment && week === thisWeek && (
          <button className={isPro ? 'primary-button' : 'secondary-button locked'} onClick={apply}>{isPro ? <Zap size={16} /> : <Lock size={16} />}{isPro ? t(r.adjustment.kcal > 0 ? 'Raise target by {n} kcal' : 'Lower target by {n} kcal', { n: Math.abs(r.adjustment.kcal) }) : t('Unlock with Pro')}</button>
        )}
        {r.prs > 0 && <p className="form-note ok"><Trophy size={14} /> {t('{n} personal records this week. Nice work.', { n: r.prs })}</p>}
      </div>

      <div className="panel">
        <SectionTitle title={t("Coach's take")} subtitle={t('A short written review from the AI coach, using the numbers above.')} />
        {!session ? <p className="form-note"><Link to="/profile">{t('Sign in or create one')}</Link></p>
          : !ai.enabled ? <p className="form-note">{t('The AI coach is not configured on this server yet.')}</p>
            : <>
              <AiQuota />
              {take ? <div className="bubble assistant review-take">{renderText(take)}</div>
                : <button className="primary-button" disabled={busy} onClick={() => void askCoach()}>{busy ? <><RefreshCw className="spin" size={16} />{t('Thinking…')}</> : <><Bot size={16} />{t('Get the coach\'s review')}</>}</button>}
              {error && <p className="form-note warn" role="alert">{error}</p>}
              {take && <Link className="link-button" to="/coach"><Sparkles size={14} />{t('Continue in coach chat')}</Link>}
            </>}
      </div>
    </section>
  )
}
