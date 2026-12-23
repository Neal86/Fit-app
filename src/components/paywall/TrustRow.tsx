import { CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react'
import { useI18n } from '../../i18n'

export function TrustRow({ aiDailyLimit }: { aiDailyLimit: number }) {
  const { t } = useI18n()
  const items = [
    {
      icon: CheckCircle2,
      title: 'Cancel anytime',
      text: 'Change or cancel your plan any time from your profile. You keep Pro until the end of the period.',
    },
    {
      icon: ShieldCheck,
      title: 'Secure Stripe payment',
      text: 'Payments are processed securely by Stripe. We never see or store your card details.',
    },
    {
      icon: Sparkles,
      title: 'Fair use for AI',
      text: 'Unlimited AI coaching is subject to a fair-use limit of {n} requests in 24 hours so it stays fast for everyone.',
    },
  ] as const

  return (
    <ul className="pp-trust" aria-label={t('Why you can subscribe with confidence')}>
      {items.map((item) => {
        const Icon = item.icon
        return (
          <li key={item.title}>
            <span className="pp-trust-icon" aria-hidden="true"><Icon size={20} /></span>
            <span>
              <strong>{t(item.title)}</strong>
              <small>{t(item.text, { n: aiDailyLimit })}</small>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
