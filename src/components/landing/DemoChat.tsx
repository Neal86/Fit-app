import type { CSSProperties } from 'react'
import { Bot, Sparkles } from 'lucide-react'
import { useI18n } from '../../i18n'
import { useInView } from './useInView'

const MESSAGES = [
  { role: 'user', text: 'Only 30 minutes today — and my legs are sore from yesterday.' },
  { role: 'coach', text: 'No problem. I swapped squats for a 30-minute upper-body session with dumbbells.' },
  { role: 'user', text: 'Lunch is takeout. What should I order?' },
  { role: 'coach', text: 'Grilled chicken rice bowl — about 620 kcal and 42 g protein. Log it in one tap.', chip: 'Plan updated: Upper body · 30 min' },
] as const

export function DemoChat() {
  const { t } = useI18n()
  const { ref, inView } = useInView<HTMLDivElement>()

  return (
    <section ref={ref} className={`lp-card lp-chat${inView ? ' is-visible' : ''}`} aria-label={`${t('AI coach chat')} — ${t('Example')}`}>
      <div className="lp-card-head">
        <span className="lp-card-title"><span className="lp-card-icon"><Bot size={16} aria-hidden="true" /></span>{t('AI coach chat')}</span>
        <span className="lp-pill">{t('Example')}</span>
      </div>
      <div className="lp-bubbles">
        {MESSAGES.map((message, index) => (
          <div key={index} className={`lp-bubble-row ${message.role}`} style={{ '--lp-i': index } as CSSProperties}>
            <p className="lp-bubble">
              <span className="lp-sr">{message.role === 'user' ? t('You') : t('Coach')}: </span>
              {t(message.text)}
              {'chip' in message && (
                <span className="lp-action-chip"><Sparkles size={13} aria-hidden="true" />{t(message.chip)}</span>
              )}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}
