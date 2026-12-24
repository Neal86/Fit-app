import { useI18n } from '../../i18n'

export type WeekDayStatus = 'planned' | 'done' | 'rest'
export type WeekDayInfo = {
  date: string
  weekday: string
  weekdayLabel: string
  dayNumber: number
  status: WeekDayStatus
  isToday: boolean
}

const SHORT_STATUS: Record<WeekDayStatus, string> = {
  planned: 'Plan',
  done: 'Done',
  rest: 'Rest',
}
const FULL_STATUS: Record<WeekDayStatus, string> = {
  planned: 'Planned',
  done: 'Done',
  rest: 'Rest day',
}

export function WeekStrip({
  days,
  selected,
  onSelect,
}: {
  days: WeekDayInfo[]
  selected: string
  onSelect: (date: string) => void
}) {
  const { t } = useI18n()
  return (
    <div className="dt-week-strip" role="group" aria-label={t('Weekly plan')}>
      {days.map((d) => {
        const active = d.date === selected
        const shortStatus = t(SHORT_STATUS[d.status])
        const fullStatus = t(FULL_STATUS[d.status])
        return (
          <button
            key={d.date}
            type="button"
            className={`dt-week-day is-${d.status}${active ? ' is-selected' : ''}${d.isToday ? ' is-today' : ''}`}
            aria-pressed={active}
            aria-label={`${d.weekdayLabel} ${d.dayNumber} ${shortStatus}${fullStatus === shortStatus ? '' : ` — ${fullStatus}`}`}
            onClick={() => onSelect(d.date)}
          >
            <span className="dt-week-name">{d.weekdayLabel}</span>
            <b className="dt-week-date">{d.dayNumber}</b>
            <span className="dt-week-status">{t(SHORT_STATUS[d.status])}</span>
          </button>
        )
      })}
    </div>
  )
}
