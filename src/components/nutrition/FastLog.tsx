import { useState } from 'react'
import { Camera, Copy, Plus, ScanBarcode, Search, Zap } from 'lucide-react'
import { useI18n } from '../../i18n'
import type { AddTab } from '../AddFood'
import type { FoodEntry } from '../../types'

export type FrequentFood = { entry: FoodEntry; count: number }

export function FastLog({ onOpen, canScan, canPhoto, frequent, onQuickAdd, canCopyYesterday, copyDisabled, onCopyYesterday }: {
  onOpen: (tab: AddTab) => void
  canScan: boolean
  canPhoto: boolean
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
      <div className="fv-fastlog-actions">
        <button type="button" className="fv-btn fv-btn-primary" onClick={() => onOpen('search')}><Search size={17} aria-hidden="true" />{t('Search')}</button>
        {canScan && <button type="button" className="fv-btn fv-btn-soft" onClick={() => onOpen('barcode')}><ScanBarcode size={17} aria-hidden="true" />{t('Scan barcode')}</button>}
        {canPhoto && <button type="button" className="fv-btn fv-btn-soft" onClick={() => onOpen('photo')}><Camera size={17} aria-hidden="true" />{t('Photo')}</button>}
        <button type="button" className={`fv-btn fv-btn-soft${quickOpen ? ' active' : ''}`} aria-expanded={quickOpen} aria-controls="fv-quick-panel" onClick={() => setQuickOpen((v) => !v)}><Plus size={17} aria-hidden="true" />{t('Quick add')}</button>
        {canCopyYesterday && (
          <button type="button" className="fv-btn fv-btn-soft" disabled={copyDisabled} title={copyDisabled ? t('Copy yesterday works when this day has no entries yet.') : undefined} onClick={onCopyYesterday}>
            <Copy size={17} aria-hidden="true" />{t('Copy yesterday')}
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
