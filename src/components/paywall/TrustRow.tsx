import { CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react'
import { useI18n } from '../../i18n'
import './trust-row-r6.css'

const TRUST_ITEMS = [
  { icon: CheckCircle2, label: 'Cancel anytime' },
  { icon: ShieldCheck, label: 'Secure payment by Stripe' },
  { icon: Sparkles, label: 'Fair-use AI on Pro' },
] as const

export function TrustRow({ className }: { className?: string }) {
  const { t } = useI18n()

  return (
    <ul className={`pp-trust ok-trust-row${className ? ` ${className}` : ''}`} aria-label={t('Why you can subscribe with confidence')}>
      {TRUST_ITEMS.map((item) => {
        const Icon = item.icon
        return (
          <li key={item.label}>
            <Icon className="ok-trust-icon" size={16} aria-hidden="true" />
            <span>{t(item.label)}</span>
          </li>
        )
      })}
    </ul>
  )
}
