import { useState } from 'react'
import { Camera, ChevronRight, Copy, Plus, ScanBarcode, Search, Zap } from 'lucide-react'
import { useI18n } from '../../i18n'
import type { AddTab } from '../AddFood'
import type { FoodEntry } from '../../types'

export type FrequentFood = { entry: FoodEntry; count: number }

export function FastLog({ onOpen, canScan, frequent, onQuickAdd, canCopyYesterday, copyDisabled, onCopyYesterday }: {
  onOpen: (tab: AddTab) => void
  canScan: boolean
  frequent: FrequentFood[]
  onQuickAdd: (entry: FoodEntry) => void
  canCopyYesterday: boolean
  copyDisabled: boolean
  onCopyYesterday: () => void
}) {
  const { t } = useI18n()
  const [quickOpen, setQuickOpen] = useState(false)
  return (
    <section className="fv-card fv-fastlog food-fast-actions" aria-labelledby="fv-fastlog-title">
      <div className="fv-fastlog-head">
        <h2 id="fv-fastlog-title"><Zap size={17} aria-hidden="true" />{t('Fast log')}</h2>
        <p className="fv-fastlog-hint">{t('Log a common food in a couple of taps.')}</p>
      </div>
      <button type="button" className="fv-snap" aria-label={t('Snap a meal')} onClick={() => onOpen('photo')}>
        <span className="fv-snap-icon" aria-hidden="true"><Camera size={24} /></span>
        <span className="fv-snap-text">
          <strong>{t('Snap a meal')}</strong>
          <small>{t('Photo, barcode or search')}</small>
        </span>
        <ChevronRight size={20} aria-hidden="true" />
      </button>
      <div className="fv-fastlog-actions" role="group" aria-label={t('More ways to log')}>
        <button type="button" className="fv-logbtn" aria-label={t('Search')} title={t('Search')} onClick={() => onOpen('search')}>
          <Search size={20} aria-hidden="true" /><span>{t('Search')}</span>
        </button>
        {canScan && (
          <button type="button" className="fv-logbtn" aria-label={t('Barcode')} title={t('Barcode')} onClick={() => onOpen('barcode')}>
            <ScanBarcode size={20} aria-hidden="true" /><span>{t('Barcode')}</span>
          </button>
        )}
        <button type="button" className={`fv-logbtn${quickOpen ? ' active' : ''}`} aria-label={t('Quick add')} title={t('Quick add')} aria-expanded={quickOpen} aria-controls="fv-quick-panel" onClick={() => setQuickOpen((v) => !v)}>
          <Plus size={20} aria-hidden="true" /><span>{t('Quick add')}</span>
        </button>
        {canCopyYesterday && (
          <button type="button" className="fv-logbtn" aria-label={t('Copy yesterday')} title={copyDisabled ? t('Copy yesterday works when this day has no entries yet.') : t('Copy yesterday')} disabled={copyDisabled} onClick={onCopyYesterday}>
            <Copy size={20} aria-hidden="true" /><span>{t('Copy yesterday')}</span>
          </button>
        )}
      </div>
      {quickOpen && (
        <div id="fv-quick-panel" className="fv-quick-panel">
          {frequent.length > 0 ? (
            <ul className="fv-quick-list">
              {frequent.map(({ entry, count }) => (
                <li key={entry.name}>
                  <button type="button" className="fv-quick-food" onClick={() => onQuickAdd(entry)}>
                    <span>
                      <strong>{entry.name}</strong>
                      <small>{entry.grams ? `${Math.round(entry.grams)} g · ` : ''}{entry.kcal} kcal{count > 1 ? ` · ${t('logged {n} times', { n: count })}` : ''}</small>
                    </span>
                    <b aria-hidden="true"><Plus size={15} /></b>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>{t('Foods you log often will show up here for one-tap logging.')}</p>
          )}
        </div>
      )}
    </section>
  )
}
