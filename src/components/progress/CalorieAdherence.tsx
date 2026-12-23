import { Check, X } from 'lucide-react'
import { useStore } from '../../storeContext'
import { useI18n } from '../../i18n'
import { SectionTitle } from '../ui'
import { dayTargets } from '../../lib/coach'
import { dailyTargets, dayTotals } from '../../lib/nutrition'
import { addDays, localDate, parseLocal, shortDate, startOfWeek, today } from '../../lib/dates'
import { SmallEmpty } from './SmallEmpty'

type DotStatus = 'on' | 'off' | 'empty' | 'future'

export function CalorieAdherence() {
  const { state } = useStore()
  const { t, locale } = useI18n()
  const todayKey = today()
  const weekStart = localDate(startOfWeek(new Date()))
  const targetBase = dailyTargets(state.profile).kcal
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const rows = days.map((date) => {
    const target = dayTargets(state, date).kcal
    const eaten = dayTotals(state.foodLog, date).kcal
    const future = date > todayKey
    const logged = eaten > 0
    const tolerance = Math.max(100, Math.round(target * 0.1))
    const status: DotStatus = future ? 'future' : logged ? (Math.abs(eaten - target) <= tolerance ? 'on' : 'off') : 'empty'
    return { date, status }
  })
  const onTarget = rows.filter((r) => r.status === 'on').length
  const loggedDays = rows.filter((r) => r.status === 'on' || r.status === 'off').length
  const statusLabel = (status: DotStatus) => {
    if (status === 'on') return t('On target')
    if (status === 'off') return t('Off target')
    if (status === 'future') return t('Upcoming')
    return t('Not logged')
  }
  const summary = t('{on} of {logged} logged days on target this week. Target {n} kcal per day.', {
    on: onTarget,
    logged: loggedDays,
    n: targetBase.toLocaleString(),
  })

  return (
    <section className="panel pv-card pv-adherence" data-testid="calorie-adherence">
      <SectionTitle
        title={t('Calorie adherence')}
        subtitle={t('Days on target this week - target {n} kcal', { n: targetBase.toLocaleString() })}
        action={<span className="pv-pill">{t('{on} of {n} days on target', { on: onTarget, n: 7 })}</span>}
      />
      <p className="pv-sr">{summary}</p>
      <div className="pv-dots" role="group" aria-label={t('Days on target this week')}>
        {rows.map((row) => (
          <div key={row.date} className={`pv-dot-col ${row.status}`}>
            <span
              className="pv-day-dot"
              role="img"
              aria-label={t('{day}: {status}', { day: shortDate(row.date), status: statusLabel(row.status) })}
              title={`${shortDate(row.date)} · ${statusLabel(row.status)}`}
            >
              {row.status === 'on' && <Check aria-hidden="true" />}
              {row.status === 'off' && <X aria-hidden="true" />}
            </span>
            <small aria-hidden="true">{parseLocal(row.date).toLocaleDateString(locale, { weekday: 'narrow' })}</small>
          </div>
        ))}
      </div>
      {loggedDays === 0 && (
        <div className="pv-adherence-empty">
          <SmallEmpty title={t('No meals logged this week')} text={t('Log food to see which days land on target.')} />
        </div>
      )}
    </section>
  )
}
