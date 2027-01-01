import { addDays } from './dates'
import type { MedDose } from '../types'

/** Weekly injectables; liraglutide is daily. */
export function nextDoseDate(d: Pick<MedDose, 'medication' | 'date'>) {
  return addDays(d.date, d.medication === 'liraglutide' ? 1 : 7)
}

export function sortDoses(list: MedDose[]) {
  return [...list].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
}
