import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Bot, Lightbulb, Lock, RefreshCw, Send, Sparkles, Trash2, Zap } from 'lucide-react'
import { useStore, uid } from '../storeContext'
import { useI18n } from '../i18n'
import { AiQuota } from '../components/AiQuota'
import { isQuotaError } from '../lib/pro'
import { PageHeader, SectionTitle } from '../components/ui'
import { coachContext, weeklyReport } from '../lib/progress'
import { api } from '../lib/api'
import { shortDate } from '../lib/dates'
import type { ChatMessage } from '../types'

const PROMPTS = [
  'Review my week and tell me the one thing to focus on next.',
  'What should I eat after training to hit my protein?',
  "I've missed a few workouts. How do I get back on track?",
  'My progress has stalled. What should I change?',
]

/** Minimal, safe markdown: paragraphs, bullet lists and **bold**. */
function renderText(text: string) {
  const inline = (line: string) => line.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>))
  const blocks: ReactNode[] = []
  let list: string[] = []
  const flush = () => { if (list.length) { blocks.push(<ul key={blocks.length}>{list.map((l, i) => <li key={i}>{inline(l)}</li>)}</ul>); list = [] } }
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    const bullet = /^([-*•]|\d+\.)\s+(.*)/.exec(line)
    if (bullet) { list.push(bullet[2]); continue }
    flush()
    if (line) blocks.push(<p key={blocks.length}>{inline(line.replace(/^#+\s*/, ''))}</p>)
  }
  flush()
  return blocks
}

export default function Coach() {
  const { state, update, session, ai, account, isPro, showUpgrade, refreshAccount } = useStore()
  const { t, tm } = useI18n()
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const endRef = useRef<HTMLDivElement>(null)
  const report = weeklyReport(state)
  const chat = state.coachChat

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [chat.length, busy])

  const send = async (text: string) => {
    const content = text.trim()
    if (!content || !session || busy) return
    const userMsg: ChatMessage = { id: uid(), role: 'user', content, createdAt: new Date().toISOString() }
    const history = [...state.coachChat, userMsg]
    update((s) => ({ ...s, coachChat: [...s.coachChat, userMsg].slice(-80) }))
    setInput(''); setBusy(true); setError('')
    try {
      const res = await api.aiCoach(session.token, coachContext(state), history.slice(-12).map((m) => ({ role: m.role, content: m.content })))
      const reply: ChatMessage = { id: uid(), role: 'assistant', content: res.reply, createdAt: new Date().toISOString() }
      update((s) => ({ ...s, coachChat: [...s.coachChat, reply].slice(-80) }))
    } catch (err) {
      if (isQuotaError(err)) { showUpgrade(t((err as Error).message)); update((s) => ({ ...s, coachChat: s.coachChat.filter((m) => m.id !== userMsg.id) })); setInput(content) }
      else setError(t((err as Error).message))
    } finally { setBusy(false); void refreshAccount() }
  }

  const clear = () => { if (confirm(t('Clear the conversation?'))) update((s) => ({ ...s, deleted: [...s.deleted, ...s.coachChat.map((m) => m.id)], coachChat: [] })) }
  const apply = () => {
    if (!report.adjustment) return
    const delta = report.adjustment.kcal
    update((s) => ({ ...s, profile: { ...s.profile, calorieAdjustment: s.profile.calorieAdjustment + delta } }), t(delta > 0 ? 'Daily target raised by {n} kcal' : 'Daily target lowered by {n} kcal', { n: Math.abs(delta) }))
  }

  return (
    <section className="coach-page">
      <PageHeader eyebrow={t('AI coach')} title={t('Your coach')} subtitle={t('Weekly check-ins, nutrition help and plan adjustments, based on your own data.')} />

      <div className="panel">
        <SectionTitle title={t('Weekly check-in')} subtitle={t('Week of {date} · {done}/{target} sessions · food logged {n} days', { date: shortDate(report.weekStart), done: report.sessions, target: report.target, n: report.daysLogged })} />
        <ul className="insights">{report.insights.map((i) => <li key={i.text}><Lightbulb size={16} />{tm(i)}</li>)}</ul>
        {report.adjustment && (isPro
          ? <div className="adjust-card"><Zap size={18} /><div><strong>{t('Suggested: {n} kcal/day', { n: `${report.adjustment.kcal > 0 ? '+' : ''}${report.adjustment.kcal}` })}</strong><small>{tm(report.adjustment.reason)}</small></div><button className="secondary-button small" onClick={apply}>{t('Apply')}</button></div>
          : <Link to="/pro" className="adjust-card locked"><Lock size={18} /><div><strong>{t('Your target needs a tune-up')}</strong><small>{t('Pro adjusts your calories to your real weight trend.')}</small></div><Sparkles size={16} /></Link>)}
        {state.profile.calorieAdjustment !== 0 && <p className="form-note">{t('Current coach adjustment: {n} kcal/day.', { n: `${state.profile.calorieAdjustment > 0 ? '+' : ''}${state.profile.calorieAdjustment}` })} <button className="link-button inline" onClick={() => update((s) => ({ ...s, profile: { ...s.profile, calorieAdjustment: 0 } }), t('Adjustment reset'))}>{t('Reset')}</button></p>}
      </div>

      <div className="panel chat-panel">
        <SectionTitle title={t('Ask the coach')} action={chat.length ? <button className="icon-button" aria-label={t('Clear conversation')} onClick={clear}><Trash2 /></button> : undefined} />
        {!session ? <p className="form-note">{t('The AI coach needs an account so your data can be sent securely.')} <Link to="/profile">{t('Sign in or create one')}</Link></p>
          : !ai.enabled ? <p className="form-note">{t('The AI coach is not configured on this server yet. The weekly check-in above still works offline.')}</p>
            : account && account.mail && !account.verified ? <p className="form-note warn">{t('Verify your email to use the AI coach. Check your inbox or resend the email from your profile.')} <Link to="/profile">{t('Profile')}</Link></p>
            : <>
              <AiQuota />
              <div className="chat-log" aria-live="polite">
                {!chat.length && <div className="chat-empty"><Bot size={28} /><p>{t("Ask about training, food, recovery, or your progress. The coach sees your goal, targets, plan and this week's numbers.")}</p></div>}
                {chat.map((m) => <div key={m.id} className={`bubble ${m.role}`}>{m.role === 'assistant' ? renderText(m.content) : m.content}</div>)}
                {busy && <div className="bubble assistant typing"><RefreshCw className="spin" size={14} /> {t('Thinking…')}</div>}
                <div ref={endRef} />
              </div>
              {error && <p className="form-note warn" role="alert">{error}</p>}
              {!chat.length && <div className="prompt-chips">{PROMPTS.map((p) => <button key={p} className="chip" onClick={() => void send(t(p))}>{t(p)}</button>)}</div>}
              <form className="chat-input" onSubmit={(e) => { e.preventDefault(); void send(input) }}>
                <textarea rows={1} maxLength={1000} placeholder={t('Message your coach…')} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(input) } }} />
                <button className="primary-button" disabled={busy || !input.trim()} aria-label={t('Send')}><Send size={17} /></button>
              </form>
              <p className="form-note">{t('General fitness guidance, not medical advice. For pain, injury or health conditions, see a qualified professional.')}</p>
            </>}
      </div>
    </section>
  )
}
