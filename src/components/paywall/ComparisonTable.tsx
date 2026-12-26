import { Check, Minus } from 'lucide-react'
import { useI18n } from '../../i18n'
import { COMPARE_ROWS } from '../../lib/pro'

type Row = { label: string; free: string | boolean; pro: string | boolean }

const EXTRA_ROWS: Row[] = [
  { label: 'Progress insights', free: true, pro: true },
  { label: 'Family sharing', free: false, pro: true },
]

const ROWS: Row[] = [...COMPARE_ROWS, ...EXTRA_ROWS]

function Cell({ value, freeN }: { value: string | boolean; freeN: number }) {
  const { t } = useI18n()
  if (value === true) {
    return (
      <span className="pp-mark pp-mark-yes">
        <Check size={18} strokeWidth={2.6} aria-hidden="true" />
        <span className="pp-sr">{t('Included')}</span>
      </span>
    )
  }
  if (value === false) {
    return (
      <span className="pp-mark pp-mark-no">
        <Minus size={18} strokeWidth={2.6} aria-hidden="true" />
        <span className="pp-sr">{t('Not included')}</span>
      </span>
    )
  }
  return <span className="pp-mark-text">{t(value, { n: freeN })}</span>
}

export function ComparisonTable({ freeN, familySize }: { freeN: number; familySize: number }) {
  const { t } = useI18n()
  return (
    <div className="pp-compare-wrap">
      <table className="pp-compare">
        <caption className="pp-sr">{t('Free vs Pro comparison')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('Feature')}</th>
            <th scope="col">{t('Free')}</th>
            <th scope="col" className="pp-pro-col">{t('Pro')}</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.label}>
              <th scope="row">{t(row.label)}</th>
              <td><Cell value={row.free} freeN={freeN} /></td>
              <td className="pp-pro-col"><Cell value={row.pro} freeN={freeN} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="pp-compare-note">{t('Family sharing is included with the Family plan for up to {n} people.', { n: familySize })}</p>
    </div>
  )
}
