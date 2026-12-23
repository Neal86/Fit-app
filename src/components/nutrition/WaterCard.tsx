import { Droplets } from 'lucide-react'
import { useI18n } from '../../i18n'

export function WaterCard({ water, targetMl, onAdd, onUndo }: { water: number; targetMl: number; onAdd: (ml: number) => void; onUndo: () => void }) {
  const { t } = useI18n()
  const pct = targetMl > 0 ? Math.min(100, Math.max(0, Math.round((water / targetMl) * 100))) : 0
  return (
    <section className="fv-card fv-water panel water-card" aria-labelledby="fv-water-title">
      <div className="fv-water-head">
        <span className="fv-water-icon" aria-hidden="true"><Droplets size={22} /></span>
        <div>
          <h2 id="fv-water-title">{t('Water')}</h2>
          <p><strong>{(water / 1000).toFixed(2)} L</strong><small>{t('of {n} L water', { n: (targetMl / 1000).toFixed(1) })}</small></p>
        </div>
        <span className="fv-water-pct">{pct}%</span>
      </div>
      <div className="fv-water-track" role="progressbar" aria-label={t('Water progress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i style={{ width: `${pct}%` }} /></div>
      <div className="fv-water-actions">
        <button type="button" className="fv-btn fv-btn-soft" onClick={() => onAdd(250)}>+250 ml</button>
        <button type="button" className="fv-btn fv-btn-soft" onClick={() => onAdd(500)}>+500 ml</button>
        {water > 0 && <button type="button" className="fv-link" onClick={onUndo}>{t('Undo')}</button>}
      </div>
    </section>
  )
}
