export function ChartSkeleton({ label }: { label: string }) {
  return (
    <div className="pv-skeleton" role="status" aria-busy="true" aria-label={label}>
      <span className="pv-skeleton-line pv-skeleton-eyebrow" />
      <span className="pv-skeleton-line pv-skeleton-title" />
      <div className="pv-skeleton-chart" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="pv-skeleton-row" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  )
}
