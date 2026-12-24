import type { ChangeEvent } from 'react'
import { Minus, Plus } from 'lucide-react'
import { useI18n } from '../../i18n'
import './onboarding-polish.css'

type Props = {
  id: string
  label: string
  value: number | undefined
  onChange: (value: number | undefined) => void
  hint?: string
  unit?: string
  step?: number
  min?: number
  max?: number
  fallback?: number
  allowEmpty?: boolean
  inputMode?: 'numeric' | 'decimal'
  className?: string
}

const decimalsOf = (n: number) => {
  const text = String(n)
  const dot = text.indexOf('.')
  return dot === -1 ? 0 : text.length - dot - 1
}

/** Big number field with +/- steppers and a numeric mobile keyboard. */
export function NumberStepper({
  id,
  label,
  value,
  onChange,
  hint,
  unit,
  step = 1,
  min,
  max,
  fallback,
  allowEmpty = false,
  inputMode = 'numeric',
  className,
}: Props) {
  const { t } = useI18n()
  const precision = Math.max(decimalsOf(step), decimalsOf(min ?? 0), decimalsOf(max ?? 0))
  const round = (n: number) => {
    const factor = 10 ** Math.min(precision, 4)
    return Math.round(n * factor) / factor
  }
  const clamp = (n: number) => {
    let next = n
    if (min !== undefined) next = Math.max(min, next)
    if (max !== undefined) next = Math.min(max, next)
    return round(next)
  }
  const base = value === undefined ? (fallback ?? min ?? 0) : value
  const canDecrease = value === undefined || min === undefined || value > min
  const canIncrease = value === undefined || max === undefined || value < max
  const bump = (direction: 1 | -1) => {
    if (value === undefined) onChange(clamp(base))
    else onChange(clamp(value + direction * step))
  }
  const handleInput = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    if (raw === '') {
      onChange(allowEmpty ? undefined : 0)
      return
    }
    const next = Number(raw)
    if (!Number.isNaN(next)) onChange(next)
  }

  return (
    <div className={`ob-stepper${className ? ` ${className}` : ''}`}>
      <label className="ob-stepper-label" htmlFor={id}>
        {label}
        {hint && <small>{hint}</small>}
      </label>
      <div className="ob-stepper-control">
        <button
          type="button"
          className="ob-stepper-btn"
          aria-label={t('Decrease {label}', { label })}
          onClick={() => bump(-1)}
          disabled={!canDecrease}
        >
          <Minus size={20} aria-hidden="true" />
        </button>
        <input
          id={id}
          className="ob-stepper-input"
          type="number"
          inputMode={inputMode}
          step={step}
          min={min}
          max={max}
          value={value ?? ''}
          onChange={handleInput}
        />
        <button
          type="button"
          className="ob-stepper-btn"
          aria-label={t('Increase {label}', { label })}
          onClick={() => bump(1)}
          disabled={!canIncrease}
        >
          <Plus size={20} aria-hidden="true" />
        </button>
        {unit && <span className="ob-stepper-unit" aria-hidden="true">{unit}</span>}
      </div>
    </div>
  )
}
