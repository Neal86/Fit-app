import { confirmAiRequest } from '../lib/aiConsent'
import { CoachActions } from '../components/CoachActions'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { dailyActions, adaptWorkout } from '../lib/daily'
import { today } from '../lib/dates'
import { CalendarCheck, ChevronDown, Lightbulb, Lock, Sparkles, Trash2, Zap } from 'lucide-react'
import { InsightList, ReadinessCard } from '../components/CoachCards'
import { useStore, uid } from '../storeContext'
import { useI18n } from '../i18n'
import { AiQuota } from '../components/AiQuota'
import { isQuotaError } from '../lib/pro'
import { PageHeader, SectionTitle } from '../components/ui'
import { coachContext, weeklyReport } from '../lib/progress'
import { api } from '../lib/api'
import { shortDate } from '../lib/dates'
import { CoachAvatar } from '../components/coach/CoachAvatar'
import { ChatBubble } from '../components/coach/ChatBubble'
import { ChatComposer } from '../components/coach/ChatComposer'
import { CoachRail } from '../components/coach/CoachRail'
import { CoachThreadFill } from '../components/coach/CoachThreadFill'
import { FirstLoadSkeleton } from '../components/coach/FirstLoadSkeleton'
import { PromptChips } from '../components/coach/PromptChips'
import { TypingIndicator } from '../components/coach/TypingIndicator'
import { formatChatTime, formatChatTimeTitle } from '../components/coach/chatTime'
import type { ChatMessage, CoachAction } from '../types'
import '../coach-chat.css'
import '../components/coach/coach-mobile.css'

const PROMPTS = [
  "Plan today's workout",
  'What should I eat for dinner?',
  'Why did my weight go up?',
  'Adjust my calories',
]

const GUEST_REPLY = "I'd love to help with that. With a free account, your AI coach uses your plan, food log and training history to give real answers — like adjusting today's workout or suggesting a dinner that fits your {kcal} kcal target. Sign in or create a free account to get the real AI answer."

export default function Coach() {
  const { state, update, session, ai, account, isPro, showUpgrade, refreshAccount } = useStore()
  const { t, tm, lang, locale } = useI18n()
  const zh = lang === 'zh'
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [errorAt, setErrorAt] = useState('')
  const [failed, setFailed] = useState('')
  const [guestChat, setGuestChat] = useState<ChatMessage[]>([])
  const [greetingAt] = useState(() => new Date().toISOString())
  const [warming, setWarming] = useState(() => !state.preferences.reducedMotion)
  const endRef = useRef<HTMLDivElement>(null)
  const report = weeklyReport(state)
  const chat = state.coachChat
  const todayInfo = dailyActions(state, today())
  const profileName = state.profile.name.trim()
  const reducedMotion = state.preferences.reducedMotion

  const greeting = profileName
    ? t("Hi {name} — your goal is {goal}. Today you've logged {eaten} of {kcal} kcal with {proteinLeft} g protein left. This week: {done}/{target} sessions. How can I help?", {
      name: profileName, goal: t(state.profile.goal), eaten: Math.round(todayInfo.eaten.kcal), kcal: Math.round(todayInfo.targets.kcal),
      proteinLeft: todayInfo.proteinLeft, done: report.sessions, target: report.target,
    })
    : t("Hi! Your goal is {goal}. Today you've logged {eaten} of {kcal} kcal with {proteinLeft} g protein left. This week: {done}/{target} sessions. How can I help?", {
      goal: t(state.profile.goal), eaten: Math.round(todayInfo.eaten.kcal), kcal: Math.round(todayInfo.targets.kcal),
      proteinLeft: todayInfo.proteinLeft, done: report.sessions, target: report.target,
    })

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'end' })
  }, [chat.length, guestChat.length, busy, reducedMotion])

  useEffect(() => {
    if (!warming) return
    const id = window.setTimeout(() => setWarming(false), 320)
    return () => window.clearTimeout(id)
  }, [warming])

  const send = async (text: string) => {
    const content = text.trim()
    if (!content || busy) return
    if (!session) {
      const now = new Date().toISOString()
      setGuestChat((prev) => [
        ...prev,
        { id: uid(), role: 'user', content, createdAt: now },
        { id: uid(), role: 'assistant', content: t(GUEST_REPLY, { kcal: Math.round(todayInfo.targets.kcal) }), createdAt: now },
      ])
      setInput('')
      return
    }
    if (!confirmAiRequest(lang, 'coach')) return
    const userMsg: ChatMessage = { id: uid(), role: 'user', content, createdAt: new Date().toISOString() }
    const history = [...state.coachChat, userMsg]
    update((s) => ({ ...s, coachChat: [...s.coachChat, userMsg].slice(-80) }))
    setInput(''); setBusy(true); setError(''); setErrorAt(''); setFailed('')
    try {
      const res = await api.aiCoach(session.token, coachContext(state), history.slice(-12).map((m) => ({ role: m.role, content: m.content })))
      const reply: ChatMessage = { id: uid(), role: 'assistant', content: res.reply, actions: Array.isArray(res.actions)?res.actions.filter(a=>['training','short-workout','food-log','review','shared-space'].includes(a)).slice(0,3):[], createdAt: new Date().toISOString() }
      update((s) => ({ ...s, coachChat: [...s.coachChat, reply].slice(-80) }))
    } catch (err) {
      if (isQuotaError(err)) {
        showUpgrade(t((err as Error).message))
        update((s) => ({ ...s, coachChat: s.coachChat.filter((m) => m.id !== userMsg.id) }))
        setInput(content)
      } else {
        update((s) => ({ ...s, coachChat: s.coachChat.filter((m) => m.id !== userMsg.id) }))
        setError(t((err as Error).message))
        setErrorAt(new Date().toISOString())
        setFailed(content)
        setInput(content)
      }
    } finally { setBusy(false); void refreshAccount() }
  }

  const retry = () => { if (failed) void send(failed) }
  const clear = () => {
    if (!session) {
      setGuestChat([])
      if (chat.length) update((s) => ({ ...s, deleted: [...s.deleted, ...s.coachChat.map((m) => m.id)], coachChat: [] }))
      return
    }
    if (confirm(t('Clear the conversation?'))) update((s) => ({ ...s, deleted: [...s.deleted, ...s.coachChat.map((m) => m.id)], coachChat: [] }))
  }
  const apply = () => {
    if (!report.adjustment) return
    const delta = report.adjustment.kcal
    update((s) => ({ ...s, profile: { ...s.profile, calorieAdjustment: s.profile.calorieAdjustment + delta } }), t(delta > 0 ? 'Daily target raised by {n} kcal' : 'Daily target lowered by {n} kcal', { n: Math.abs(delta) }))
  }

  const actionLink = (a: CoachAction) => {
    const routes: Record<string, [string, string, string]> = { training: ['/train', 'Open training plan', '打开训练计划'], 'food-log': ['/nutrition', 'Log food', '记录饮食'], review: ['/review', 'Weekly review', '每周总结'], 'shared-space': ['/family', 'Shared space', '好友空间'] }
    if (a === 'short-workout') { const d = dailyActions(state, today()), m = Math.min(30, state.profile.sessionMinutes), w = d.workout && adaptWorkout(d.workout, state.profile, m, state.profile.equipment); if (!w?.exercises.length || d.done) return null; return <Link key={a} className="secondary-button small" to={'/train/' + w.id + '?minutes=' + m + '&equipment=' + state.profile.equipment}>{zh ? '预览短时训练' : 'Preview short workout'}</Link> }
    const r = routes[a]; if (!r) return null
    return <Link key={a} className="secondary-button small" to={r[0]} state={a === 'food-log' ? { add: 'search' } : undefined}>{r[zh ? 2 : 1]}</Link>
  }

  const threadCount = chat.length + guestChat.length
  const showEmptyThread = threadCount === 0 && !busy && !error
  const canChat = Boolean(session) && ai.enabled && !(account && account.mail && !account.verified)
  const gateNote = !session
    ? <>{t('The AI coach needs an account so your data can be sent securely.')} <Link to="/profile">{t('Sign in or create one')}</Link></>
    : !ai.enabled
      ? t('The AI coach is not configured on this server yet. The weekly check-in above still works offline.')
      : <>{t('Verify your email to use the AI coach. Check your inbox or resend the email from your profile.')} <Link to="/profile">{t('Profile')}</Link></>

  return (
    <section className="coach-page coach-chat-page">
      <PageHeader eyebrow={t('AI coach')} title={t('Your coach')} subtitle={t('Weekly check-ins, nutrition help and plan adjustments, based on your own data.')} />

      <div className="coach-workspace">
      <div className="coach-chat" aria-label={t('Coach chat')}>
        <div className="coach-chat-top">
          <div className="coach-identity">
            <CoachAvatar size={40} />
            <div>
              <strong>{t('Coach Oki')}</strong>
              <small>{t('Uses your plan, food and training log')}</small>
            </div>
          </div>
          {(chat.length > 0 || guestChat.length > 0) && (
            <button type="button" className="icon-button coach-clear" aria-label={t('Clear conversation')} onClick={clear}>
              <Trash2 size={18} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="coach-chat-log" role="log" aria-live="polite" aria-relevant="additions text" aria-label={t('Conversation with your coach')}>
          <ChatBubble
            role="assistant"
            content={greeting}
            time={formatChatTime(greetingAt, locale)}
            dateTime={greetingAt}
            timeTitle={formatChatTimeTitle(greetingAt, locale)}
          />
          {showEmptyThread && (
            <CoachThreadFill prompts={PROMPTS} onPick={(p) => void send(p)} disabled={busy} />
          )}
          {chat.map((m) => (
            <ChatBubble
              key={m.id}
              role={m.role}
              content={m.content}
              time={formatChatTime(m.createdAt, locale)}
              dateTime={m.createdAt}
              timeTitle={formatChatTimeTitle(m.createdAt, locale)}
              actions={m.role === 'assistant' && Array.isArray(m.actions) && m.actions.length > 0 ? m.actions.slice(0, 3).map(actionLink) : undefined}
            />
          ))}
          {!session && guestChat.map((m) => (
            <ChatBubble
              key={m.id}
              role={m.role}
              content={m.content}
              time={formatChatTime(m.createdAt, locale)}
              dateTime={m.createdAt}
              timeTitle={formatChatTimeTitle(m.createdAt, locale)}
              actions={m.role === 'assistant' ? <Link className="primary-button small coach-guest-cta" to="/profile">{t('Sign in or create a free account')}</Link> : undefined}
            />
          ))}
          {busy && <TypingIndicator label={t('Thinking...')} reduced={reducedMotion} />}
          {error && (
            <ChatBubble
              role="error"
              content={error}
              time={formatChatTime(errorAt, locale)}
              dateTime={errorAt}
              timeTitle={formatChatTimeTitle(errorAt, locale)}
              onRetry={failed ? retry : undefined}
              retryLabel={t('Retry')}
              retryDisabled={busy}
            />
          )}
          {warming && <FirstLoadSkeleton />}
          <div ref={endRef} />
        </div>

        <div className="coach-composer-area">
          {canChat ? (
            <>
              <AiQuota />
              {!showEmptyThread && <PromptChips prompts={PROMPTS} onPick={(p) => void send(p)} disabled={busy} />}
              <ChatComposer value={input} onChange={setInput} onSend={() => void send(input)} busy={busy} />
              <p className="coach-disclaimer">{t('General fitness guidance, not medical advice. For pain, injury or health conditions, see a qualified professional.')}</p>
            </>
          ) : !session ? (
            <>
              <p className="coach-guest-note">
                {t('Guest preview — sign in for real AI answers.')}{' '}
                <Link to="/profile">{t('Sign in or create a free account')}</Link>
              </p>
              {!showEmptyThread && <PromptChips prompts={PROMPTS} onPick={(p) => void send(p)} disabled={busy} />}
              <ChatComposer value={input} onChange={setInput} onSend={() => void send(input)} busy={busy} />
              <p className="coach-disclaimer">{t('General fitness guidance, not medical advice. For pain, injury or health conditions, see a qualified professional.')}</p>
            </>
          ) : (
            <p className="form-note coach-gate">{gateNote}</p>
          )}
        </div>
      </div>
      <CoachRail prompts={PROMPTS} onPick={(p) => void send(t(p))} disabled={busy} />
      </div>

      <details className="coach-insights">
        <summary>
          <span className="coach-insights-title">
            <Lightbulb size={18} aria-hidden="true" />
            <span>
              <strong>{t('Insights')}</strong>
              <small>{t('Actions, readiness and weekly check-in')}</small>
            </span>
          </span>
          <ChevronDown className="coach-insights-chevron" size={18} aria-hidden="true" />
        </summary>
        <div className="coach-insights-body">
          <CoachActions />
          <InsightList limit={6} />
          <ReadinessCard />
          <Link to="/review" className="review-link panel"><CalendarCheck size={20} /><span><strong>{t('Weekly review')}</strong><small>{t('Training, food and weight together, and what to change next.')}</small></span><b>›</b></Link>

          <div className="panel">
            <SectionTitle title={t('Weekly check-in')} subtitle={t(report.daysLogged === 1 ? 'Week of {date} · {done}/{target} sessions · food logged 1 day' : 'Week of {date} · {done}/{target} sessions · food logged {n} days', { date: shortDate(report.weekStart), done: report.sessions, target: report.target, n: report.daysLogged })} />
            <ul className="insights">{report.insights.map((i) => <li key={i.text}><Lightbulb size={16} />{tm(i)}</li>)}</ul>
            {report.adjustment && (isPro
              ? <div className="adjust-card"><Zap size={18} /><div><strong>{t('Suggested: {n} kcal/day', { n: `${report.adjustment.kcal > 0 ? '+' : ''}${report.adjustment.kcal}` })}</strong><small>{tm(report.adjustment.reason)}</small></div><button className="secondary-button small" onClick={apply}>{t('Apply')}</button></div>
              : <Link to="/pro" className="adjust-card locked"><Lock size={18} /><div><strong>{t('Your target needs a tune-up')}</strong><small>{t('Pro adjusts your calories to your real weight trend.')}</small></div><Sparkles size={16} /></Link>)}
            {state.profile.calorieAdjustment !== 0 && <p className="form-note">{t('Current coach adjustment: {n} kcal/day.', { n: `${state.profile.calorieAdjustment > 0 ? '+' : ''}${state.profile.calorieAdjustment}` })} <button className="link-button inline" onClick={() => update((s) => ({ ...s, profile: { ...s.profile, calorieAdjustment: 0 } }), t('Adjustment reset'))}>{t('Reset')}</button></p>}
          </div>
        </div>
      </details>
    </section>
  )
}
