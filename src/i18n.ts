import { useCallback, useEffect } from 'react'
import { useStore } from './storeContext'
import { ZH, ZH_CONTENT } from './i18n/zh'
import { ZH_LANDING } from './i18n/zh-landing'
import { ZH_ONBOARDING } from './i18n/zh-onboarding'
import { ZH_TRAINMOTION } from './i18n/zh-trainmotion'
import { ZH_FOODCAL } from './i18n/zh-foodcal'
import { ZH_EXVISUAL } from './i18n/zh-exvisual'
import { ZH_COACHMOB } from './i18n/zh-coachmob'
import { ZH_LANDPAY } from './i18n/zh-landpay'
import { ZH_ONBPOLISH } from './i18n/zh-onbpolish'
import { ZH_TRAINPROG } from './i18n/zh-trainprog'
import { ZH_PAYWALL } from './i18n/zh-paywall'
import { ZH_COACHGUEST } from './i18n/zh-coachguest'
import { ZH_TODAY } from './i18n/zh-today'
import { ZH_PROGRESS } from './i18n/zh-progress'
import { ZH_COACH } from './i18n/zh-coach'
import { ZH_FOOD } from './i18n/zh-food'
import { ZH_EXPHOTOS } from './i18n/zh-exphotos'
import { ZH_EXDB } from './i18n/zh-exdb'
import { ZH_LABEL } from './i18n/zh-label'
import { ZH_HEALTHWRITE } from './i18n/zh-healthwrite'
import { ZH_INLINE } from './i18n/zh-inline'
import { ZH_GLP1 } from './i18n/zh-glp1'
import { ZH_MEALPLAN } from './i18n/zh-mealplan'
import { ES, ES_CONTENT, ES_EXDB, ES_EXINFO } from './i18n/es'
import { EXERCISE_INFO } from './lib/exerciseInfo'
import { cachedDbI18n, loadExerciseDbI18n, useDbI18nVersion } from './lib/exerciseDbI18n'
import { setDateLocale } from './lib/dates'
import type { Language } from './types'

export type Lang = 'en' | 'zh' | 'es'
export type Params = Record<string, string | number>
/** A translatable message: English template plus parameters. */
export type Msg = { text: string; params?: Params }

export function resolveLang(pref: Language | undefined): Lang {
  if (pref === 'en' || pref === 'zh' || pref === 'es') return pref
  const nav = typeof navigator !== 'undefined' ? navigator.language.toLowerCase() : 'en'
  return nav.startsWith('zh') ? 'zh' : nav.startsWith('es') ? 'es' : 'en'
}

const fill = (tpl: string, params?: Params) => (params ? tpl.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m)) : tpl)

/** Translate a UI string. English text is the key; missing entries fall back to English. */
export function translate(lang: Lang, text: string, params?: Params) {
  return fill(lang === 'zh' ? ZH[text] ?? ZH_FOODCAL[text] ?? ZH_PAYWALL[text] ?? ZH_LANDING[text] ?? ZH_ONBOARDING[text] ?? ZH_COACH[text] ?? ZH_FOOD[text] ?? ZH_PROGRESS[text] ?? ZH_TODAY[text] ?? ZH_COACHGUEST[text] ?? ZH_TRAINPROG[text] ?? ZH_ONBPOLISH[text] ?? ZH_LANDPAY[text] ?? ZH_COACHMOB[text] ?? ZH_EXVISUAL[text] ?? ZH_TRAINMOTION[text] ?? ZH_EXPHOTOS[text] ?? ZH_LABEL[text] ?? ZH_HEALTHWRITE[text] ?? ZH_INLINE[text] ?? ZH_GLP1[text] ?? ZH_MEALPLAN[text] ?? text : lang === 'es' ? ES[text] ?? text : text, params)
}

/** Translate app content such as workout titles, categories, reps and day names. */
export function translateContent(lang: Lang, text: string) {
  if (!text || lang === 'en') return text
  if (lang === 'es') {
    const hit = ES_CONTENT[text]
    if (hit) return hit
    const sfx = /^(.*) ([A-G])$/.exec(text)
    if (sfx && ES_CONTENT[sfx[1]]) return `${ES_CONTENT[sfx[1]]} ${sfx[2]}`
    return text.replace(/(\d+(?:[–-]\d+)?)\s*sec hard/g, '$1 s intensos').replace(/(\d+(?:[–-]\d+)?)\s*sec\b/g, '$1 s')
  }
  const direct = ZH_CONTENT[text]
  if (direct) return direct
  // "Full Body A B" style suffixes
  const suffix = /^(.*) ([A-G])$/.exec(text)
  if (suffix && ZH_CONTENT[suffix[1]]) return `${ZH_CONTENT[suffix[1]]} ${suffix[2]}`
  // Reps / durations
  return text
    .replace(/(\d+(?:[–-]\d+)?)\s*sec hard/g, '$1 秒冲刺')
    .replace(/(\d+(?:[–-]\d+)?)\s*sec/g, '$1 秒')
    .replace(/(\d+(?:[–-]\d+)?)\s*min/g, '$1 分钟')
}

const SERVING_WORDS: [RegExp, string][] = [
  [/\b(\d+) large\b/g, '$1 个大的'], [/\b(\d+) medium\b/g, '$1 个中等'], [/\bmedium\b/g, '中份'], [/\bcups?\b/g, '杯'], [/\bslices?\b/g, '片'], [/\bpieces?\b/g, '个'],
  [/\bbowl\b/g, '碗'], [/\bplate\b/g, '盘'], [/\bservings?\b/g, '份'], [/\bcan drained\b/g, '罐（沥干）'], [/\bcan\b/g, '罐'], [/\bscoop\b/g, '勺'],
  [/\btbsp\b/g, '汤匙'], [/\bhandful\b/g, '一把'], [/\bsquares\b/g, '块'], [/\bwhites\b/g, '个蛋清'], [/\bfruit\b/g, '个'], [/\bbun\b/g, '个'], [/\bstick\b/g, '根'],
  [/\bregular bowl\b/g, '普通碗'], [/\blarge bowl\b/g, '大碗'], [/\bpack\b/g, '包'], [/\bsandwich\b/g, '个'], [/\btart\b/g, '个'], [/\brolls\b/g, '卷'], [/\bentrée\b/g, '份'], [/\bside\b/g, '小份'],
  [/\bburrito\b/g, '个'], [/\bburger\b/g, '个'], [/\bmeal\b/g, '餐'], [/\bear\b/g, '根'], [/\bedible\b/g, '可食部分'], [/\begg\b/g, '个'], [/\bcup\b/g, '杯'],
]

const ES_SERVING_WORDS: [RegExp, string][] = [
  [/\b(\d+) large\b/g, '$1 grande'], [/\b(\d+) medium\b/g, '$1 mediano'], [/\bmedium\b/g, 'mediano'], [/\bcups?\b/g, 'taza'], [/\bslices?\b/g, 'rebanada'], [/\bpieces?\b/g, 'pieza'],
  [/\bregular bowl\b/g, 'tazón normal'], [/\blarge bowl\b/g, 'tazón grande'], [/\bbowl\b/g, 'tazón'], [/\bplate\b/g, 'plato'], [/\bservings?\b/g, 'porción'], [/\bcan drained\b/g, 'lata escurrida'], [/\bcan\b/g, 'lata'],
  [/\bscoop\b/g, 'medida'], [/\btbsp\b/g, 'cda'], [/\bhandful\b/g, 'puñado'], [/\bsquares\b/g, 'cuadritos'], [/\bwhites\b/g, 'claras'], [/\bfruit\b/g, 'fruta'], [/\bstick\b/g, 'barra'], [/\bpack\b/g, 'paquete'],
  [/\bside\b/g, 'acompañamiento'], [/\bmeal\b/g, 'comida'], [/\begg\b/g, 'huevo'], [/\bedible\b/g, 'parte comestible'],
]

/** Serving descriptions such as "1 cup (158 g)". */
export function translateServing(lang: Lang, label: string) {
  if (lang === 'es') return ES_SERVING_WORDS.reduce((out, [re, es]) => out.replace(re, es), label)
  if (lang !== 'zh') return label
  return SERVING_WORDS.reduce((out, [re, zh]) => out.replace(re, zh), label)
}

export function exerciseName(lang: Lang, id: string, fallback: string) {
  const base = id.replace(/-\d+$/, '')
  if (lang === 'es') return ES_EXINFO[base] ?? (base.startsWith('fdb-') ? ES_EXDB[base.slice(4)] ?? cachedDbI18n('es', base)?.name : undefined) ?? fallback
  if (lang !== 'zh') return fallback
  return EXERCISE_INFO[base]?.zhName ?? (base.startsWith('fdb-') ? ZH_EXDB[base.slice(4)] ?? cachedDbI18n('zh', base)?.name : undefined) ?? translateContent(lang, fallback)
}

export function useI18n() {
  const { state } = useStore()
  const lang = resolveLang(state.preferences.language)
  const locale = lang === 'zh' ? 'zh-CN' : lang === 'es' ? 'es' : undefined
  useEffect(() => { setDateLocale(locale); document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang }, [lang, locale])
  const t = useCallback((text: string, params?: Params) => translate(lang, text, params), [lang])
  const tm = useCallback((m: Msg) => translate(lang, m.text, m.params), [lang])
  const tc = useCallback((text: string) => translateContent(lang, text), [lang])
  // Library moves in the plan need their Chinese/Spanish names; the file loads once and exName re-renders after it.
  const needsLib = lang !== 'en' && !!state.workouts?.some((w) => w.exercises.some((e) => e.id.startsWith('fdb-')))
  useEffect(() => { if (needsLib) void loadExerciseDbI18n(lang) }, [needsLib, lang])
  const dbI18n = useDbI18nVersion()
  const exName = useCallback((id: string, fallback: string) => { void dbI18n; return exerciseName(lang, id, fallback) }, [lang, dbI18n])
  const ts = useCallback((label: string) => translateServing(lang, label), [lang])
  return { t, tm, tc, ts, exName, lang, locale }
}
