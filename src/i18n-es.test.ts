import { describe, expect, it } from 'vitest'
import { ES, ES_CONTENT, ES_EXDB, ES_EXINFO, ES_FOODS } from './i18n/es'
import { ZH, ZH_CONTENT } from './i18n/zh'
import { ZH_EXDB } from './i18n/zh-exdb'
import { EXERCISE_INFO } from './lib/exerciseInfo'
import { FOODS } from './lib/foods'
import { exerciseName, resolveLang, translate, translateContent, translateServing } from './i18n'

const zhModules = import.meta.glob('./i18n/zh-*.ts', { eager: true }) as Record<string, Record<string, Record<string, string>>>
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',')

describe('Spanish UI (FIT-PEER-10)', () => {
  it('resolves es from the preference and the device', () => {
    expect(resolveLang('es')).toBe('es')
  })
  it('translates UI strings and keeps placeholders', () => {
    expect(translate('es', 'Rest')).toBe('Descanso')
    expect(translate('es', 'Ready, {name}.', { name: 'Ana' })).toContain('Ana')
  })
  it('covers every string the Chinese UI covers', () => {
    const keys = new Set(Object.keys(ZH))
    for (const [path, mod] of Object.entries(zhModules)) {
      if (path.includes('zh-exdb')) continue
      for (const dict of Object.values(mod)) for (const k of Object.keys(dict)) keys.add(k)
    }
    const missing = [...keys].filter((k) => typeof ES[k] !== 'string')
    expect(missing).toEqual([])
  })
  it('has no Chinese text and matching placeholders', () => {
    for (const [k, v] of Object.entries(ES)) {
      expect(v, k).not.toMatch(/[\u3400-\u9fff]/)
      expect(placeholders(v), k).toBe(placeholders(k))
    }
  })
  it('names exercises, foods and plan content', () => {
    expect(Object.keys(ES_EXDB).sort()).toEqual(Object.keys(ZH_EXDB).sort())
    expect(Object.keys(ES_EXINFO).sort()).toEqual(Object.keys(EXERCISE_INFO).sort())
    expect(FOODS.every((f) => ES_FOODS[f.id])).toBe(true)
    expect(Object.keys(ZH_CONTENT).every((k) => ES_CONTENT[k])).toBe(true)
    const lib = Object.keys(ES_EXDB)[0]
    expect(exerciseName('es', `fdb-${lib}-2`, 'x')).toBe(ES_EXDB[lib])
    const core = Object.keys(ES_EXINFO)[0]
    expect(exerciseName('es', core, 'x')).toBe(ES_EXINFO[core])
    const title = Object.keys(ES_CONTENT)[0]
    expect(translateContent('es', title)).toBe(ES_CONTENT[title])
    expect(translateServing('es', '1 cup (158 g)')).toBe('1 taza (158 g)')
  })
})
