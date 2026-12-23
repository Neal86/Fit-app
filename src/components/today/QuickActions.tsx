import { Bot, Scale, UtensilsCrossed } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '../../i18n'
import { useStore } from '../../storeContext'
import { wUnit } from '../../lib/units'

type QuickActionsProps = {
  weighing: boolean
  onToggleWeigh: () => void
  weight: number
  onWeightChange: (v: number) => void
  onSaveWeight: (e: React.FormEvent) => void
}

export function QuickActions({ weighing, onToggleWeigh, weight, onWeightChange, onSaveWeight }: QuickActionsProps) {
  const { state } = useStore()
  const { t } = useI18n()
  const unit = state.profile.unit
  return (
    <section className="dt-quick" aria-labelledby="dt-quick-title">
      <h2 id="dt-quick-title" className="dt-quick-title">{t('Quick actions')}</h2>
      <div className="dt-quick-row">
        <Link to="/nutrition" state={{ add: 'search' }} className="dt-quick-action">
          <UtensilsCrossed size={20} aria-hidden="true" />
          <span>{t('Log meal')}</span>
        </Link>
        <button
          type="button"
          className={`dt-quick-action${weighing ? ' is-active' : ''}`}
          aria-expanded={weighing}
          aria-controls="dt-weight-form"
          onClick={onToggleWeigh}
        >
          <Scale size={20} aria-hidden="true" />
          <span>{t('Log weight')}</span>
        </button>
        <Link to="/coach" className="dt-quick-action">
          <Bot size={20} aria-hidden="true" />
          <span>{t('Ask coach')}</span>
        </Link>
      </div>
      {weighing && (
        <form id="dt-weight-form" className="dt-weight-form" onSubmit={onSaveWeight}>
          <label htmlFor="dt-weight-input">{t('Log weight')}</label>
          <div className="dt-weight-row">
            <input
              id="dt-weight-input"
              autoFocus
              aria-label={t('Weight ({u})', { u: wUnit(unit) })}
              type="number"
              inputMode="decimal"
              step=".1"
              value={weight}
              onChange={(e) => onWeightChange(Number(e.target.value))}
            />
            <span>{wUnit(unit)}</span>
            <button className="primary-button" type="submit">{t('Save')}</button>
          </div>
        </form>
      )}
    </section>
  )
}
