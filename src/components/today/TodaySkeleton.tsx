import { useI18n } from '../../i18n'

/** Loading placeholder for the Today page while local state is read. */
export function TodaySkeleton() {
  const { t } = useI18n()
  return (
    <section className="today dt-page dt-skeleton" aria-busy="true" aria-label={t('Loading…')}>
      <div className="dt-skel-head">
        <span className="dt-skel dt-skel-line dt-skel-date" />
        <span className="dt-skel dt-skel-line dt-skel-title" />
      </div>
      <div className="dt-today-grid">
        <div className="dt-col-main">
          <div className="panel dt-skel-panel dt-skel-hero">
            <span className="dt-skel dt-skel-ring" />
            <div className="dt-skel-stack">
              <span className="dt-skel dt-skel-line" />
              <span className="dt-skel dt-skel-line short" />
              <span className="dt-skel dt-skel-line" />
            </div>
          </div>
          <div className="panel dt-skel-panel">
            <span className="dt-skel dt-skel-line dt-skel-title" />
            <span className="dt-skel dt-skel-line" />
            <span className="dt-skel dt-skel-line short" />
          </div>
        </div>
        <div className="dt-col-side">
          <div className="panel dt-skel-panel">
            <span className="dt-skel dt-skel-line dt-skel-title" />
            <span className="dt-skel dt-skel-line" />
          </div>
        </div>
      </div>
    </section>
  )
}
