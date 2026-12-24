import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { Check, Users } from 'lucide-react'
import { useI18n } from '../../i18n'

export type PlanId = 'monthly' | 'yearly' | 'family'

const PLAN_FEATURES: Record<PlanId, readonly string[]> = {
  yearly: ['All Pro AI coaching', 'Photo & text meal logging', 'Best price per month'],
  monthly: ['All Pro AI coaching', 'Photo & text meal logging', 'Flexible monthly billing'],
  family: ['Everything in Pro', 'Private data for each person', 'Invite by email'],
}

type Props = {
  value: PlanId
  onChange: (plan: PlanId) => void
  yearly: string
  yearlyPerMonth: string
  monthly: string
  saving: number
  familyPrice?: string
  familyPerPerson?: string
  familySize: number
  familyAvailable: boolean
}

export function PlanPicker({ value, onChange, yearly, yearlyPerMonth, monthly, saving, familyPrice, familyPerPerson, familySize, familyAvailable }: Props) {
  const { t } = useI18n()
  const refs = useRef<Partial<Record<PlanId, HTMLButtonElement | null>>>({})
  const ids: PlanId[] = familyAvailable && familyPrice && familyPerPerson ? ['yearly', 'monthly', 'family'] : ['yearly', 'monthly']

  const move = (event: KeyboardEvent<HTMLButtonElement>, current: PlanId) => {
    const index = ids.indexOf(current)
    if (index < 0) return
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % ids.length
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + ids.length) % ids.length
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = ids.length - 1
    if (nextIndex === null) return
    event.preventDefault()
    const next = ids[nextIndex]
    onChange(next)
    refs.current[next]?.focus()
  }

  const option = (id: PlanId, content: ReactNode) => {
    const selected = value === id
    return (
      <button
        key={id}
        ref={(el) => { refs.current[id] = el }}
        id={`pp-plan-${id}`}
        type="button"
        role="radio"
        aria-checked={selected}
        tabIndex={selected ? 0 : -1}
        data-selected={selected ? 'true' : 'false'}
        className={`pp-plan${selected ? ' is-selected' : ''}`}
        onClick={() => onChange(id)}
        onKeyDown={(event) => move(event, id)}
      >
        <span className="pp-plan-check" aria-hidden="true">{selected && <Check size={14} strokeWidth={3} />}</span>
        {content}
        <span className="pp-plan-features">
          {PLAN_FEATURES[id].map((feature) => (
            <span className="pp-plan-feature" key={feature}>
              <Check size={13} strokeWidth={3} aria-hidden="true" />
              <span>{t(feature)}</span>
            </span>
          ))}
        </span>
      </button>
    )
  }

  return (
    <div className="pp-plans" role="radiogroup" aria-label={t('Billing period')} data-count={ids.length}>
      {option(
        'yearly',
        <>
          <span className="pp-plan-top">
            {saving > 0 && <em className="pp-plan-badge pp-plan-badge-best">{t('Best value')}</em>}
            {saving > 0 && <em className="pp-plan-save">{t('Save {n}%', { n: saving })}</em>}
          </span>
          <strong className="pp-plan-name">{t('Yearly')}</strong>
          <span className="pp-plan-price">{yearlyPerMonth}<small>{t('/month')}</small></span>
          <small className="pp-plan-note">{t('{price} billed yearly', { price: yearly })}</small>
        </>,
      )}
      {option(
        'monthly',
        <>
          <span className="pp-plan-top" />
          <strong className="pp-plan-name">{t('Monthly')}</strong>
          <span className="pp-plan-price">{monthly}<small>{t('/month')}</small></span>
          <small className="pp-plan-note">{t('Billed monthly')}</small>
        </>,
      )}
      {familyAvailable && familyPrice && familyPerPerson && option(
        'family',
        <>
          <span className="pp-plan-top">
            <em className="pp-plan-badge pp-plan-badge-family">{t('Up to {n} people', { n: familySize })}</em>
          </span>
          <strong className="pp-plan-name"><Users size={15} aria-hidden="true" />{t('Family')}</strong>
          <span className="pp-plan-price">{familyPerPerson}<small>{t('/person/month')}</small></span>
          <small className="pp-plan-note">{t('{price} billed yearly', { price: familyPrice })}</small>
        </>,
      )}
    </div>
  )
}
