import { ChevronLeft } from 'lucide-react'
import { useI18n } from '../../i18n'

export function OnboardingProgress({ step, total, onBack }: { step: number; total: number; onBack?: () => void }) {
  const { t } = useI18n()
  const label = t('Step {n} of {total}', { n: step + 1, total })
  const pct = `${Math.min(100, ((step + 1) / total) * 100)}%`
  return (
    <div className="ob-progress-row">
      {onBack ? (
        <button type="button" className="ob-back" onClick={onBack} aria-label={t('Back')}>
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
      ) : (
        <span className="ob-back-spacer" aria-hidden="true" />
      )}
      <div className="ob-progress">
        <span className="ob-progress-label">{label}</span>
        <div className="ob-progress-track" role="progressbar" aria-label={label} aria-valuemin={1} aria-valuemax={total} aria-valuenow={step + 1} aria-valuetext={label}>
          <i className="ob-progress-fill" style={{ width: pct }} />
        </div>
      </div>
      <div className="ob-live" aria-live="polite" aria-atomic="true">{label}</div>
    </div>
  )
}
