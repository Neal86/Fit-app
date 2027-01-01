import { ApiError } from './api'

/** Features shown on the paywall, in order of value to the user. */
export const PRO_FEATURES = [
  { key: 'photo', title: 'Snap a meal, get the macros', text: 'Unlimited AI photo and text meal logging (fair use).' },
  { key: 'coach', title: 'AI coach that knows your data', text: 'Ask anything; answers use your plan, targets and progress.' },
  { key: 'plan', title: 'AI-built training plans', text: 'Plans that work around injuries, schedule and equipment.' },
  { key: 'meals', title: 'Meal plans that hit your macros', text: '7-day plans built from your targets, with a ready shopping list.' },
  { key: 'adapt', title: 'Smart calorie adjustments', text: 'Targets adapt weekly to your real weight trend.' },
  { key: 'review', title: "A coach who checks in", text: 'A written weekly review and alerts when you stall, slip or need more fuel.' },
] as const

export const COMPARE_ROWS: { label: string; free: string | boolean; pro: string | boolean }[] = [
  { label: 'Personalized training plan', free: true, pro: true },
  { label: 'Set-by-set logging & overload tips', free: true, pro: true },
  { label: 'Food search, barcode & manual logging', free: true, pro: true },
  { label: 'Calorie & macro targets', free: true, pro: true },
  { label: 'Weight trend & goal date', free: true, pro: true },
  { label: 'Training & food connected (calorie cycling, recovery check)', free: true, pro: true },
  { label: 'Weekly review & coach alerts', free: true, pro: true },
  { label: 'Cloud sync, no ads', free: true, pro: true },
  { label: 'AI photo & text meal logging', free: '{n} / week', pro: 'Unlimited*' },
  { label: 'AI coach chat', free: '{n} / week', pro: 'Unlimited*' },
  { label: 'AI-built training plans', free: '{n} / week', pro: 'Unlimited*' },
  { label: "AI-written weekly review", free: '{n} / week', pro: 'Unlimited*' },
  { label: 'Smart calorie adjustments', free: false, pro: true },
  { label: '7-day meal plan & shopping list', free: false, pro: true },
]

export const isQuotaError = (err: unknown) => err instanceof ApiError && err.code === 'ai_quota'
