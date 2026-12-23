import type { CSSProperties } from 'react'
import { TrendingDown } from 'lucide-react'
import { useI18n } from '../../i18n'
import { useInView } from './useInView'

const VALUES = [78.0, 77.4, 76.8, 76.2, 75.5, 74.9, 74.3, 73.8]
const GOAL = 72
const VIEW_W = 360
const VIEW_H = 210
const PAD = { left: 38, right: 18, top: 22, bottom: 30 }
const MIN = 70
const MAX = 80
const xAt = (index: number) => PAD.left + (index / (VALUES.length - 1)) * (VIEW_W - PAD.left - PAD.right)
const yAt = (value: number) => PAD.top + ((MAX - value) / (MAX - MIN)) * (VIEW_H - PAD.top - PAD.bottom)
const LINE = VALUES.map((value, index) => `${index ? 'L' : 'M'}${xAt(index).toFixed(1)},${yAt(value).toFixed(1)}`).join(' ')
const AREA = `${LINE} L${xAt(VALUES.length - 1).toFixed(1)},${yAt(MIN).toFixed(1)} L${xAt(0).toFixed(1)},${yAt(MIN).toFixed(1)} Z`
const GRID_TICKS = [80, 76]

export function TrendCard() {
  const { t } = useI18n()
  const { ref, inView } = useInView<HTMLElement>()
  const summary = t('Example weight trend: {from} kg down to {to} kg over 8 weeks, approaching the {goal} kg goal.', { from: '78.0', to: '73.8', goal: String(GOAL) })

  return (
    <section ref={ref} className={`lp-card lp-trend-card${inView ? ' is-visible' : ''}`} aria-label={`${t('Weight trend')} — ${t('Example')}`}>
      <div className="lp-card-head">
        <span className="lp-card-title"><span className="lp-card-icon"><TrendingDown size={16} aria-hidden="true" /></span>{t('Weight trend')}</span>
        <span className="lp-pill">{t('Example')}</span>
      </div>
      <svg className="lp-chart" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} role="img" aria-label={summary}>
        <defs>
          <linearGradient id="lp-weight-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--lp-action)" stopOpacity="0.26" />
            <stop offset="1" stopColor="var(--lp-action)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <text x={PAD.left - 8} y={12} textAnchor="end" className="lp-axis-unit">kg</text>
        {GRID_TICKS.map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={VIEW_W - PAD.right} y1={yAt(tick)} y2={yAt(tick)} className="lp-grid" />
            <text x={PAD.left - 8} y={yAt(tick) + 3.5} textAnchor="end">{tick}</text>
          </g>
        ))}
        <line x1={PAD.left} x2={VIEW_W - PAD.right} y1={yAt(GOAL)} y2={yAt(GOAL)} className="lp-goal" />
        <text x={PAD.left - 8} y={yAt(GOAL) + 3.5} textAnchor="end">{GOAL}</text>
        <text x={VIEW_W - PAD.right} y={yAt(GOAL) - 7} textAnchor="end" className="lp-goal-label">{t('Goal {w} kg', { w: GOAL })}</text>
        <path d={AREA} className="lp-area" fill="url(#lp-weight-area)" />
        <path d={LINE} className="lp-trend-line" pathLength={1} />
        {VALUES.map((value, index) => (
          <circle
            key={index}
            cx={xAt(index)}
            cy={yAt(value)}
            r={index === VALUES.length - 1 ? 4.5 : 3}
            className={`lp-dot${index === VALUES.length - 1 ? ' last' : ''}`}
            style={{ '--lp-di': index } as CSSProperties}
          />
        ))}
        <text x={xAt(0)} y={VIEW_H - 8} textAnchor="start">{t('Week {n}', { n: 1 })}</text>
        <text x={xAt(3)} y={VIEW_H - 8} textAnchor="middle">{t('Week {n}', { n: 4 })}</text>
        <text x={xAt(VALUES.length - 1)} y={VIEW_H - 8} textAnchor="end">{t('Week {n}', { n: 8 })}</text>
      </svg>
      <div className="lp-trend-caption">
        <strong>{t('-4.2 kg in 8 weeks')}</strong>
        <span>{t('From {from} kg to {to} kg · goal {goal} kg', { from: '78.0', to: '73.8', goal: String(GOAL) })}</span>
      </div>
      <table className="lp-sr">
        <caption>{t('Example weight trend data')}</caption>
        <thead><tr><th scope="col">{t('Week')}</th><th scope="col">{t('Weight (kg)')}</th></tr></thead>
        <tbody>
          {VALUES.map((value, index) => (
            <tr key={index}><td>{t('Week {n}', { n: index + 1 })}</td><td>{value.toFixed(1)}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
