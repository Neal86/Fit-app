import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Bot, Lightbulb, RefreshCw, Send, Trash2, Zap } from 'lucide-react'
import { useStore, uid } from '../storeContext'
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
  const { state, update, session, ai } = useStore()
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
      setError((err as Error).message)
    } finally { setBusy(false) }
  }

  const clear = () => { if (confirm('Clear the conversation?')) update((s) => ({ ...s, deleted: [...s.deleted, ...s.coachChat.map((m) => m.id)], coachChat: [] })) }
  const apply = () => {
    if (!report.adjustment) return
    const delta = report.adjustment.kcal
    update((s) => ({ ...s, profile: { ...s.profile, calorieAdjustment: s.profile.calorieAdjustment + delta } }), `Daily target ${delta > 0 ? 'raised' : 'lowered'} by ${Math.abs(delta)} kcal`)
  }

  return (
    <section className="coach-page">
      <PageHeader eyebrow="AI coach" title="Your coach" subtitle="Weekly check-ins, nutrition help and plan adjustments, based on your own data." />

      <div className="panel">
        <SectionTitle title="Weekly check-in" subtitle={`Week of ${shortDate(report.weekStart)} · ${report.sessions}/${report.target} sessions · food logged ${report.daysLogged} day${report.daysLogged === 1 ? '' : 's'}`} />
        <ul className="insights">{report.insights.map((i) => <li key={i}><Lightbulb size={16} />{i}</li>)}</ul>
        {report.adjustment && <div className="adjust-card"><Zap size={18} /><div><strong>Suggested: {report.adjustment.kcal > 0 ? '+' : ''}{report.adjustment.kcal} kcal/day</strong><small>{report.adjustment.reason}</small></div><button className="secondary-button small" onClick={apply}>Apply</button></div>}
        {state.profile.calorieAdjustment !== 0 && <p className="form-note">Current coach adjustment: {state.profile.calorieAdjustment > 0 ? '+' : ''}{state.profile.calorieAdjustment} kcal/day. <button className="link-button inline" onClick={() => update((s) => ({ ...s, profile: { ...s.profile, calorieAdjustment: 0 } }), 'Adjustment reset')}>Reset</button></p>}
      </div>

      <div className="panel chat-panel">
        <SectionTitle title="Ask the coach" action={chat.length ? <button className="icon-button" aria-label="Clear conversation" onClick={clear}><Trash2 /></button> : undefined} />
        {!session ? <p className="form-note">The AI coach needs an account so your data can be sent securely. <Link to="/profile">Sign in or create one</Link>.</p>
          : !ai.enabled ? <p className="form-note">The AI coach is not configured on this server yet. The weekly check-in above still works offline.</p>
            : <>
              <div className="chat-log" aria-live="polite">
                {!chat.length && <div className="chat-empty"><Bot size={28} /><p>Ask about training, food, recovery, or your progress. The coach sees your goal, targets, plan and this week's numbers.</p></div>}
                {chat.map((m) => <div key={m.id} className={`bubble ${m.role}`}>{m.role === 'assistant' ? renderText(m.content) : m.content}</div>)}
                {busy && <div className="bubble assistant typing"><RefreshCw className="spin" size={14} /> Thinking…</div>}
                <div ref={endRef} />
              </div>
              {error && <p className="form-note warn" role="alert">{error}</p>}
              {!chat.length && <div className="prompt-chips">{PROMPTS.map((p) => <button key={p} className="chip" onClick={() => void send(p)}>{p}</button>)}</div>}
              <form className="chat-input" onSubmit={(e) => { e.preventDefault(); void send(input) }}>
                <textarea rows={1} maxLength={1000} placeholder="Message your coach…" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(input) } }} />
                <button className="primary-button" disabled={busy || !input.trim()} aria-label="Send"><Send size={17} /></button>
              </form>
              <p className="form-note">General fitness guidance, not medical advice. For pain, injury or health conditions, see a qualified professional.</p>
            </>}
      </div>
    </section>
  )
}
