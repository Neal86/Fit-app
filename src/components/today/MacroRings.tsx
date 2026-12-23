import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '../../i18n'
import type { Totals } from '../../lib/nutrition'

type ProgressRingProps = {
  percent: number
  size: number
  stroke: number
  color: string
  className?: string
  over?: boolean
  ariaLabel?: string
  children: ReactNode
}

export function ProgressRing({ percent, size, stroke, color, className = '', over, ariaLabel, children }: ProgressRingProps) {
  const radius = (size - stroke) / 2
  const clamped = Math.max(0, Math.min(1, percent))
  const offset = 100 - clamped * 100
  const style = {
    '--dt-ring-size': `${size}px`,
    '--dt-ring-color': color,
    '--dt-ring-offset': offset,
  } as CSSProperties
  return (
    <div
      className={`dt-ring${over ? ' is-over' : ''}${className ? ` ${className}` : ''}`}
      style={style}
      role="img"
      aria-label={ariaLabel}
    >
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true" focusable="false">
        <circle className="dt-ring-track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} fill="none" />
        <circle
          className="dt-ring-fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          fill="none"
          pathLength={100}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="dt-ring-center">{children}</div>
    </div>
  )
}

const MACROS: { key: 'protein' | 'carbs' | 'fat'; label: string; color: string }[] = [
  { key: 'protein', label: 'Protein', color: 'var(--dt-macro-protein)' },
  { key: 'carbs', label: 'Carbs', color: 'var(--dt-macro-carbs)' },
  { key: 'fat', label: 'Fat', color: 'var(--dt-macro-fat)' },
]

export type MacroRingsProps = {
  eaten: Totals
  targets: Totals
  burned: number
}

const num = (n: number) => Math.round(n).toLocaleString('en-US')

export function MacroRings({ eaten, targets, burned }: MacroRingsProps) {
  const { t } = useI18n()
  const budget = Math.max(1, targets.kcal + Math.max(0, burned))
  const left = budget - eaten.kcal
  const over = left < 0
  const caloriePct = eaten.kcal / budget
  const calorieLabel = t('{eaten} of {goal} calories eaten', { eaten: num(eaten.kcal), goal: num(budget) })

  return (
    <section className="panel dt-hero" aria-labelledby="dt-hero-title">
      <div className="dt-hero-head">
        <h2 id="dt-hero-title">{t('Calories')}</h2>
        <span className="dt-hero-note">{t('Tap a ring to log food')}</span>
      </div>
      <div className="dt-hero-main">
        <Link to="/nutrition" className="dt-ring-link dt-ring-link--lg" aria-label={calorieLabel}>
          <ProgressRing
            percent={caloriePct}
            size={164}
            stroke={14}
            color={over ? 'var(--dt-error)' : 'var(--dt-action)'}
            over={over}
            className="dt-ring--lg"
            ariaLabel={calorieLabel}
          >
            <span className="dt-ring-kicker">{over ? t('Over target') : t('Calories left')}</span>
            <strong>{num(Math.abs(left))}</strong>
            <small>{t('kcal')}</small>
          </ProgressRing>
        </Link>
        <dl className="dt-hero-stats">
          <div>
            <dt>{t('Eaten')}</dt>
            <dd>{num(eaten.kcal)}</dd>
          </div>
          <div>
            <dt>{t('Goal')}</dt>
            <dd>{num(targets.kcal)}</dd>
          </div>
          <div>
            <dt>{t('Burned')}</dt>
            <dd>{burned > 0 ? `+${num(burned)}` : '0'}</dd>
          </div>
        </dl>
      </div>
      <div className="dt-macro-rings" role="group" aria-label={t('Macros')}>
        {MACROS.map(({ key, label, color }) => {
          const value = eaten[key]
          const target = targets[key]
          const remaining = Math.max(0, target - value)
          const aria = t('{value} of {target} grams of {macro} eaten', {
            value: num(value),
            target: num(target),
            macro: t(key),
          })
          return (
            <Link key={key} to="/nutrition" className="dt-ring-link dt-ring-link--sm" aria-label={aria}>
              <ProgressRing
                percent={target > 0 ? value / target : 0}
                size={88}
                stroke={8}
                color={color}
                over={target > 0 && value > target}
                className="dt-ring--sm"
                ariaLabel={aria}
              >
                <strong>{Math.round(remaining)}<small>g</small></strong>
                <span>{t(label)}</span>
              </ProgressRing>
              <span className="dt-ring-caption">{t('{n} g left', { n: Math.round(remaining) })}</span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
