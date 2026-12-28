import { translate, type Lang } from '../i18n'

/** Ask before the action mutates chat history, compresses a photo or sends data. */
export function confirmAiRequest(lang: string, kind: 'photo' | 'food' | 'coach' | 'plan' | 'review') {
  const l: Lang = lang === 'zh' ? 'zh' : lang === 'es' ? 'es' : 'en'
  const data = {
    photo: 'the selected meal photo',
    food: 'your meal description',
    coach: 'recent messages, profile, plan, food and weight summaries, and recent workout notes',
    plan: 'your training request and planning profile',
    review: 'your profile, plan, recent workout notes and weekly nutrition, training and weight summaries',
  }
  return window.confirm(translate(l, 'Allow OkiFit to send {data} to a third-party AI provider for this request? You can cancel and continue logging manually.', { data: translate(l, data[kind]) }))
}
