import { useI18n } from '../../i18n'

export function FoodSkeleton() {
  const { t } = useI18n()
  const label = t('Loading food log…')
  return (
    <div className="fv-skeleton" aria-busy="true" aria-label={label}>
      <span className="fv-sr">{label}</span>
      <div className="fv-skel fv-skel-hero" aria-hidden="true">
        <div className="fv-skel-lines"><i /><i /><i /></div>
        <div className="fv-skel-ring" />
        <div className="fv-skel-macros"><i /><i /><i /></div>
      </div>
      <div className="fv-skel fv-skel-row" aria-hidden="true"><i /><i /><i /><i /></div>
      <div className="fv-skel fv-skel-meal" aria-hidden="true"><i /><i /><i /></div>
      <div className="fv-skel fv-skel-meal" aria-hidden="true"><i /><i /></div>
    </div>
  )
}
