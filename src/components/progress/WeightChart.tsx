import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { ArrowDownRight, ArrowUpRight, Minus, Scale, Trash2 } from 'lucide-react'
import { useStore, uid } from '../../storeContext'
import { useI18n } from '../../i18n'
import { SectionTitle } from '../ui'
import { addDays, daysBetween, shortDate, today } from '../../lib/dates'
import { dailyTargets } from '../../lib/nutrition'
import { fmtWeight, fmtWeightDelta, fromDisplayWeight, toDisplayWeight, wUnit } from '../../lib/units'
import type { WeightEntry } from '../../types'
import { ChartSkeleton } from './ChartSkeleton'
import './progress-trainprog.css'

const RANGES = [
  { key: '1W', days: 7, label: '1W' },
  { key: '1M', days: 30, label: '1M' },
  { key: '3M', days: 90, label: '3M' },
  { key: 'All', days: 3650, label: 'All' },
] as const
type RangeKey = (typeof RANGES)[number]['key']

type Pt = { x: number; y: number }

function smoothLine(points: Pt[]) {
  if (!points.length) return ''
  if (points.length === 1) return `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`
  let d = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[Math.min(points.length - 1, i + 2)]
    const c1x = p1.x + (p2.x - p0.x) / 6
    const c1y = p1.y + (p2.y - p0.y) / 6
    const c2x = p2.x - (p3.x - p1.x) / 6
    const c2y = p2.y - (p3.y - p1.y) / 6
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`
  }
  return d
}

function niceTicks(min: number, max: number, target = 5) {
  const span = max - min
  if (!(span > 0)) return [min]
  const rough = span / target
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const residual = rough / magnitude
  const step = (residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 2.5 ? 2.5 : residual <= 5 ? 5 : 10) * magnitude
  const start = Math.ceil(min / step - 1e-9) * step
  const out: number[] = []
  for (let v = start; v <= max + 1e-9; v += step) out.push(Number(v.toFixed(2)))
  return out.length ? out : [min, max]
}

const formatTick = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1))

function useContainerWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(fallback)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const next = Math.round(el.getBoundingClientRect().width)
      if (next > 0) setWidth(next)
    }
    update()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update)
      return () => window.removeEventListener('resize', update)
    }
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

export function WeightChart({ loading = false }: { loading?: boolean }) {
  if (loading) return <WeightChartSkeleton />
  return <WeightChartContent />
}

function WeightChartSkeleton() {
  const { t } = useI18n()
  return (
    <section className="panel pv-card pv-weight-card" aria-busy="true">
      <ChartSkeleton label={t('Loading chart')} />
    </section>
  )
}

function WeightChartContent() {
  const { state, update } = useStore()
  const { t } = useI18n()
  const [range, setRange] = useState<RangeKey>('3M')
  const [logging, setLogging] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const tabRefs = useRef<Record<RangeKey, HTMLButtonElement | null>>({ '1W': null, '1M': null, '3M': null, All: null })
  const [chartRef, measuredWidth] = useContainerWidth(640)
  const rawId = useId()
  const idPrefix = rawId.replace(/[^a-zA-Z0-9_-]/g, '')
  const unit = state.profile.unit
  const todayKey = today()

  const allWeights = useMemo(
    () => state.weightHistory
      .filter((w) => Number.isFinite(w.weightKg) && w.weightKg > 0 && w.date <= todayKey)
      .sort((a, b) => a.date.localeCompare(b.date)),
    [state.weightHistory, todayKey],
  )
  const selectedRange = RANGES.find((r) => r.key === range) ?? RANGES[2]
  const fromDate = addDays(todayKey, -selectedRange.days)
  const visible = useMemo(() => allWeights.filter((w) => w.date >= fromDate), [allWeights, fromDate])
  const sparse = visible.length < 2

  const currentKg = visible.at(-1)?.weightKg ?? allWeights.at(-1)?.weightKg ?? state.profile.weightKg
  const rate = dailyTargets(state.profile).weeklyChangeKg
  const startKg = sparse ? currentKg : visible[0].weightKg
  const actualGoalKg = state.profile.targetWeightKg
  const projectedGoalKg = actualGoalKg ?? Math.round((currentKg + rate * 12) * 10) / 10
  const goalKg = projectedGoalKg

  const deltaKg = currentKg - startKg
  const deltaClass = deltaKg === 0 || actualGoalKg === undefined
    ? ''
    : Math.sign(deltaKg) === Math.sign(actualGoalKg - startKg)
      ? 'good'
      : 'away'
  const DeltaIcon = deltaKg > 0.05 ? ArrowUpRight : deltaKg < -0.05 ? ArrowDownRight : Minus

  const summary = sparse
    ? t('Example projection from {current} to {goal} at {rate} per week. Log two weigh-ins to see your real trend.', {
      current: fmtWeight(currentKg, unit),
      goal: fmtWeight(goalKg, unit),
      rate: fmtWeightDelta(rate, unit),
    })
    : t('Weight chart from {start} to {current}: {change} since start. Goal {goal}. {n} weigh-ins.', {
      start: fmtWeight(startKg, unit),
      current: fmtWeight(currentKg, unit),
      change: fmtWeightDelta(deltaKg, unit),
      goal: fmtWeight(goalKg, unit),
      n: visible.length,
    })

  const width = Math.max(280, measuredWidth)
  const H = 240
  const pad = { l: width < 380 ? 40 : 48, r: 16, t: 30, b: 34 }
  const currentDisplay = toDisplayWeight(currentKg, unit)
  const goalDisplay = toDisplayWeight(goalKg, unit)
  const values = sparse
    ? [currentDisplay, goalDisplay]
    : [...visible.map((w) => toDisplayWeight(w.weightKg, unit)), goalDisplay]
  // Keep the line from being squeezed against the frame: pad the y domain by 2 display units on each side.
  const min = Math.min(...values) - 2
  const max = Math.max(...values) + 2
  const sy = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b)
  const ticks = niceTicks(min, max)
  const goalY = sy(goalDisplay)

  const firstDate = visible[0]?.date ?? todayKey
  const lastDate = visible[visible.length - 1]?.date ?? todayKey
  const spanDays = daysBetween(firstDate, lastDate)
  // Reserve a slice of the right side for the dashed projection when there is real trend data.
  const projectionDays = sparse ? 0 : Math.max(7, Math.round(Math.max(spanDays, 7) * 0.28))
  const xSpan = spanDays > 0 ? spanDays + projectionDays : 0
  const points = visible.map((w, i) => {
    const x = xSpan > 0
      ? pad.l + (daysBetween(firstDate, w.date) / xSpan) * (width - pad.l - pad.r)
      : pad.l + (visible.length > 1 ? i / (visible.length - 1) : 0.5) * (width - pad.l - pad.r)
    return { x, y: sy(toDisplayWeight(w.weightKg, unit)), weight: w }
  })
  const linePath = smoothLine(points)
  const areaPath = points.length
    ? `${linePath} L${points[points.length - 1].x.toFixed(1)},${(H - pad.b).toFixed(1)} L${points[0].x.toFixed(1)},${(H - pad.b).toFixed(1)} Z`
    : ''
  const ghostPoints = sparse
    ? Array.from({ length: 16 }, (_, i) => {
      const progress = i / 15
      const eased = 1 - (1 - progress) ** 1.6
      const value = currentDisplay + (goalDisplay - currentDisplay) * eased
      return { x: pad.l + progress * (width - pad.l - pad.r), y: sy(value) }
    })
    : []
  const ghostPath = smoothLine(ghostPoints)
  const lastPoint = points[points.length - 1]
  const projectionEnd = { x: width - pad.r, y: goalY }
  const projectionPath = !sparse && lastPoint && projectionEnd.x - lastPoint.x > 4
    ? smoothLine([lastPoint, projectionEnd])
    : ''
  const projectionMid = sparse
    ? ghostPoints[8] ?? { x: (pad.l + width - pad.r) / 2, y: goalY }
    : lastPoint
      ? { x: (lastPoint.x + projectionEnd.x) / 2, y: (lastPoint.y + goalY) / 2 }
      : { x: (pad.l + width - pad.r) / 2, y: goalY }
  const projectionLabelX = Math.min(width - pad.r - 26, Math.max(pad.l + 26, projectionMid.x))
  const projectionLabelY = Math.max(16, Math.min(H - pad.b - 6, projectionMid.y - 10))
  const goalLabelY = Math.max(14, Math.min(H - pad.b - 6, goalY - 8))
  const labelIndexes = sparse
    ? []
    : visible.length > 2 && width >= 380
      ? [...new Set([0, Math.floor((visible.length - 1) / 2), visible.length - 1])]
      : [...new Set([0, visible.length - 1])]

  const toggleLog = () => {
    if (!logging) {
      setDraft(String(toDisplayWeight(currentKg, unit)))
      setError('')
    }
    setLogging((open) => !open)
  }

  const submitWeight = (e: FormEvent) => {
    e.preventDefault()
    const kg = Math.round(fromDisplayWeight(Number(draft), unit) * 10) / 10
    if (!Number.isFinite(kg) || kg < 30 || kg > 300) {
      setError(t('Enter a weight between 30 and 300 kg.'))
      return
    }
    update((s) => ({
      ...s,
      profile: { ...s.profile, weightKg: kg },
      weightHistory: [
        ...s.weightHistory.filter((w) => w.date !== todayKey),
        { id: uid(), date: todayKey, weightKg: kg },
      ].sort((a, b) => a.date.localeCompare(b.date)),
    }), t('Weight logged'))
    setError('')
    setDraft('')
    setLogging(false)
  }

  const removeWeight = (id: string) => update((s) => {
    const weightHistory = s.weightHistory.filter((w) => w.id !== id)
    const latest = weightHistory[weightHistory.length - 1]
    return { ...s, weightHistory, deleted: [...s.deleted, id], profile: latest ? { ...s.profile, weightKg: latest.weightKg } : s.profile }
  }, t('Weigh-in removed'))

  const onTabKey = (e: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index
    if (e.key === 'ArrowRight') next = (index + 1) % RANGES.length
    else if (e.key === 'ArrowLeft') next = (index - 1 + RANGES.length) % RANGES.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = RANGES.length - 1
    else return
    e.preventDefault()
    const key = RANGES[next].key
    setRange(key)
    tabRefs.current[key]?.focus()
  }

  const logButton = (
    <button type="button" className="primary-button" aria-expanded={logging} onClick={toggleLog} data-testid="weight-cta">
      <Scale size={16} aria-hidden="true" />
      {t("Log today's weight")}
    </button>
  )

  return (
    <section className="panel pv-card pv-weight-card" aria-labelledby={`${idPrefix}-title`}>
      <div id={`${idPrefix}-title`}>
        <SectionTitle title={t('Body weight')} subtitle={t('Your logged weight over time. The dashed line is your goal.')} />
      </div>

      <div className="pv-toolbar">
        <div className="pv-tabs" role="tablist" aria-label={t('Weight time range')} data-testid="weight-range-tabs">
          {RANGES.map((r, i) => (
            <button
              key={r.key}
              ref={(el) => { tabRefs.current[r.key] = el }}
              type="button"
              role="tab"
              id={`${idPrefix}-tab-${r.key}`}
              aria-selected={range === r.key}
              aria-controls={`${idPrefix}-panel`}
              tabIndex={range === r.key ? 0 : -1}
              className="pv-tab"
              onClick={() => setRange(r.key)}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              {t(r.label)}
            </button>
          ))}
        </div>
        {!sparse && logButton}
      </div>

      <div className="pv-weight-stats" data-testid="weight-stats">
        <div>
          <span>{t('Start')}</span>
          <strong>{fmtWeight(startKg, unit)}</strong>
        </div>
        <div>
          <span>{t('Current')}</span>
          <strong>{fmtWeight(currentKg, unit)}</strong>
        </div>
        <div>
          <span>{t('Goal')}</span>
          <strong>{fmtWeight(goalKg, unit)}</strong>
          {!actualGoalKg && <small>{t('Projected')}</small>}
        </div>
        <div className={`pv-delta ${deltaClass}`}>
          <span>{t('Change since start')}</span>
          <strong>
            <DeltaIcon size={16} aria-hidden="true" />
            {fmtWeightDelta(deltaKg, unit)}
          </strong>
        </div>
      </div>

      <div id={`${idPrefix}-panel`} role="tabpanel" aria-labelledby={`${idPrefix}-tab-${range}`} className="pv-weight-panel">
        <p className="pv-sr" data-testid="weight-summary">{summary}</p>
        {sparse && (
          <div className="pv-badge-row">
            <span className="pv-badge">{t('Example projection')}</span>
          </div>
        )}
        <div className="pv-chart-wrap" ref={chartRef}>
          <svg className="pv-chart-svg" viewBox={`0 0 ${width} ${H}`} role="img" aria-label={t('Weight trend chart')} data-testid="weight-chart">
            <title>{summary}</title>
            {ticks.map((v) => (
              <g key={v}>
                <line x1={pad.l} x2={width - pad.r} y1={sy(v)} y2={sy(v)} className="pv-grid-line" />
                <text x={pad.l - 8} y={sy(v) + 4} textAnchor="end" className="pv-axis-label">{formatTick(v)}</text>
              </g>
            ))}
            <line x1={pad.l} x2={width - pad.r} y1={goalY} y2={goalY} className="pv-goal-line" data-testid="goal-line" />
            {sparse ? (
              <>
                <path d={ghostPath} className="pv-ghost-line pv-projection-line" data-testid="example-projection" />
                {ghostPoints.length > 0 && (
                  <>
                    <circle cx={ghostPoints[0].x} cy={ghostPoints[0].y} r={4.5} className="pv-dot pv-dot-current" />
                    <circle cx={ghostPoints[ghostPoints.length - 1].x} cy={ghostPoints[ghostPoints.length - 1].y} r={4.5} className="pv-dot pv-dot-goal" />
                  </>
                )}
              </>
            ) : (
              <>
                {projectionPath && <path d={projectionPath} className="pv-projection-line" data-testid="projection-line" />}
                <path d={areaPath} className="pv-area" />
                <path key={`line-${range}`} d={linePath} className="pv-line" pathLength={1} />
                {points.map((p) => (
                  <circle key={p.weight.id} cx={p.x} cy={p.y} r={4} className="pv-dot">
                    <title>{t('{date}: {weight}', { date: shortDate(p.weight.date), weight: fmtWeight(p.weight.weightKg, unit) })}</title>
                  </circle>
                ))}
              </>
            )}
            <text x={width - pad.r} y={goalLabelY} textAnchor="end" className="pv-goal-label" data-testid="goal-label">{`${t('Goal')} ${fmtWeight(goalKg, unit)}`}</text>
            <text x={projectionLabelX} y={projectionLabelY} textAnchor="middle" className="pv-projection-label" data-testid="projection-label">{t('Projected')}</text>
            {labelIndexes.map((i) => {
              const point = points[i]
              if (!point) return null
              return (
                <text
                  key={i}
                  x={point.x}
                  y={H - 10}
                  textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}
                  className="pv-axis-label"
                >
                  {shortDate(point.weight.date)}
                </text>
              )
            })}
          </svg>
        </div>

        <ul className="pv-chart-legend" data-testid="weight-legend" aria-label={t('Chart legend')}>
          <li><i className="pv-legend-swatch pv-legend-swatch--actual" aria-hidden="true" />{t('Actual')}</li>
          <li><i className="pv-legend-swatch pv-legend-swatch--projected" aria-hidden="true" />{t('Projected')}</li>
          <li><i className="pv-legend-swatch pv-legend-swatch--goal" aria-hidden="true" />{t('Goal')}</li>
        </ul>

        {sparse && (
          <div className="pv-ghost-note">
            <p>{t('Log two weigh-ins to see your real trend. This example uses your plan pace of {rate} per week.', { rate: fmtWeightDelta(rate, unit) })}</p>
            {logButton}
          </div>
        )}
      </div>

      {logging && (
        <form className="pv-log-form" onSubmit={submitWeight}>
          <label>
            {t('Weight ({u})', { u: wUnit(unit) })}
            <input
              type="number"
              inputMode="decimal"
              step=".1"
              value={draft}
              autoFocus
              onChange={(e) => setDraft(e.target.value)}
            />
          </label>
          <button type="submit" className="primary-button">{t('Save')}</button>
          <button type="button" className="secondary-button" onClick={() => { setLogging(false); setError('') }}>{t('Cancel')}</button>
          {error && <p className="pv-log-error" role="alert">{error}</p>}
        </form>
      )}

      {visible.length > 0 && (
        <details className="weigh-list">
          <summary>{t('All weigh-ins ({n})', { n: visible.length })}</summary>
          <ul>
            {[...visible].reverse().map((w: WeightEntry) => (
              <li key={w.id}>
                <span>{shortDate(w.date)}</span>
                <strong>
                  {fmtWeight(w.weightKg, unit)}
                  {w.source === 'health' ? <small className="src-tag">{t('Health')}</small> : null}
                </strong>
                <button type="button" className="icon-button danger" aria-label={t('Delete weigh-in {date}', { date: w.date })} onClick={() => removeWeight(w.id)}>
                  <Trash2 />
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
