import { useStore } from '../storeContext'
import { useI18n } from '../i18n'

/** "2 of 5 free AI uses left this week" for free accounts. */
export function AiQuota() {
  const { account, isPro, showUpgrade } = useStore()
  const { t } = useI18n()
  const plan = account?.plan
  if (isPro || !plan || plan.aiLimit === undefined) return null
  const left = Math.max(0, plan.aiLimit - (plan.aiUsed ?? 0))
  return (
    <p className={`ai-quota${left === 0 ? ' out' : ''}`}>
      {left === 0 ? t('No free AI uses left this week.') : t('{n} of {limit} free AI uses left this week.', { n: left, limit: plan.aiLimit })}{' '}
      <button className="link-button inline" onClick={() => showUpgrade()}>{t('Go unlimited')}</button>
    </p>
  )
}
