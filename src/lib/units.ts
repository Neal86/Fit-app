import type { Unit } from '../types'

const LB_PER_KG = 2.20462

export const wUnit = (unit: Unit) => (unit === 'imperial' ? 'lb' : 'kg')
/** Body or lifting weight for display, rounded to 0.1. */
export const toDisplayWeight = (kg: number, unit: Unit) => Math.round((unit === 'imperial' ? kg * LB_PER_KG : kg) * 10) / 10
export const fromDisplayWeight = (value: number, unit: Unit) => (unit === 'imperial' ? value / LB_PER_KG : value)
export const fmtWeight = (kg: number, unit: Unit) => `${toDisplayWeight(kg, unit)} ${wUnit(unit)}`
export const fmtWeightDelta = (kg: number, unit: Unit) => {
  const v = toDisplayWeight(kg, unit)
  return `${v > 0 ? '+' : ''}${v.toFixed(1)} ${wUnit(unit)}`
}

export const hUnit = (unit: Unit) => (unit === 'imperial' ? 'in' : 'cm')
export const toDisplayHeight = (cm: number, unit: Unit) => Math.round(unit === 'imperial' ? cm / 2.54 : cm)
export const fromDisplayHeight = (value: number, unit: Unit) => (unit === 'imperial' ? value * 2.54 : value)
