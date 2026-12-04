let LOCALE: string | undefined
/** Locale used for date labels; set from the interface language. */
export const setDateLocale = (locale?: string) => { LOCALE = locale }
export const dateLocale = () => LOCALE

/** Local calendar date as YYYY-MM-DD (not UTC, so late-evening entries land on the right day). */
export function localDate(d: Date = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export const today = () => localDate()

export function addDays(date: string, days: number) {
  const [y, m, d] = date.split('-').map(Number)
  return localDate(new Date(y, m - 1, d + days))
}

export function parseLocal(date: string) {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Monday 00:00 local time of the week containing `d`. */
export function startOfWeek(d: Date = new Date()) {
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const offset = (start.getDay() + 6) % 7
  start.setDate(start.getDate() - offset)
  return start
}

export const daysBetween = (a: string, b: string) => Math.round((parseLocal(b).getTime() - parseLocal(a).getTime()) / 86400000)

export const formatTime = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

export const shortDate = (date: string | Date) =>
  (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? parseLocal(date) : new Date(date)).toLocaleDateString(LOCALE, { month: 'short', day: 'numeric' })
