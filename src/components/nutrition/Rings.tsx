import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../i18n'

export function CalorieRing({ eaten, goal, empty }: { eaten: number; goal: number; empty: boolean }) {
  const { t } = useI18n()
  const safeGoal = Math.max(0, Math.round(goal))
  const eatenRounded = Math.max(0, Math.round(eaten))
  const over = safeGoal > 0 && eatenRounded > safeGoal
  const remaining = Math.max(0, safeGoal - eatenRounded)
  const overBy = Math.max(0, eatenRounded - safeGoal)
  const pct = safeGoal > 0 ? Math.min(1, eatenRounded / safeGoal) : 0
  const prev = useRef(eatenRounded)
  const [bumped, setBumped] = useState(false)

  // Give the ring a short pulse when the day's total changes after logging.
  useEffect(() => {
    if (prev.current === eatenRounded) return
    prev.current = eatenRounded
    setBumped(true)
    const timer = window.setTimeout(() => setBumped(false), 540)
    return () => window.clearTimeout(timer)
  }, [eatenRounded])

  const label = over
    ? t('{eaten} of {goal} calories eaten, {over} over goal', { eaten: eatenRounded, goal: safeGoal, over: overBy })
    : t('{eaten} of {goal} calories eaten, {remaining} remaining', { eaten: eatenRounded, goal: safeGoal, remaining })
  const big = over ? overBy : remaining
  return (
    <div className={`fv-cal-ring${over ? ' over' : ''}${empty ? ' empty' : ''}${bumped ? ' bumped' : ''}`}>
      <svg viewBox="0 0 200 200" role="img" aria-label={label}>
        <circle cx="100" cy="100" r="84" className="fv-cal-track" />
        <circle cx="100" cy="100" r="84" className="fv-cal-progress" pathLength={100} strokeDasharray={`${pct * 100} 100`} />
      </svg>
      <div className="fv-cal-center" aria-hidden="true">
        <strong>{big.toLocaleString()}</strong>
        <span>{over ? t('kcal over') : t('kcal left')}</span>
        <small>{empty ? t('Goal {n} kcal', { n: safeGoal.toLocaleString() }) : t('{eaten} / {goal} kcal', { eaten: eatenRounded.toLocaleString(), goal: safeGoal.toLocaleString() })}</small>
      </div>
    </div>
  )
}

export type MacroTone = 'protein' | 'carbs' | 'fat'

export function MacroRing({ label, value, target, tone }: { label: string; value: number; target: number; tone: MacroTone }) {
  const { t } = useI18n()
  const safeTarget = Math.max(0, Math.round(target))
  const shown = Math.max(0, Math.round(value))
  const pct = safeTarget > 0 ? Math.min(1, shown / safeTarget) : 0
  const shownPct = safeTarget > 0 ? Math.round((shown / safeTarget) * 100) : 0
  const met = safeTarget > 0 && shown >= safeTarget
  const left = Math.max(0, safeTarget - shown)
  return (
    <div className={`fv-macro fv-macro-${tone}`}>
      <div className="fv-macro-ring" role="img" aria-label={t('{label}: {value} of {target} g, {pct}%', { label, value: shown, target: safeTarget, pct: shownPct })}>
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="26" className="fv-macro-track" />
          <circle cx="32" cy="32" r="26" className="fv-macro-progress" pathLength={100} strokeDasharray={`${pct * 100} 100`} />
        </svg>
        <span aria-hidden="true">{shownPct}%</span>
      </div>
      <div className="fv-macro-info">
        <strong>{label}</strong>
        <span>{t('{value} / {target} g', { value: shown, target: safeTarget })}</span>
        <small>{met ? t('Goal met') : t('{n} g left', { n: left })}</small>
      </div>
    </div>
  )
}
