import { useEffect, useId, useRef, type CSSProperties, type PropsWithChildren, type ReactNode } from 'react'
import { BarChart3, X } from 'lucide-react'
import { useI18n } from '../i18n'

export function PageHeader({ eyebrow, title, subtitle, action }: { eyebrow?: string; title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <header className="page-header with-action">
      <div>
        {eyebrow && <span>{eyebrow}</span>}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </header>
  )
}

export function SectionTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="section-heading">
      <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
      {action}
    </div>
  )
}

export function Stat({ icon, label, value, hint }: { icon: ReactNode; label: string; value: string; hint?: string }) {
  return (
    <div className="stat-card">
      <span>{icon}</span>
      <div><small>{label}</small><strong>{value}</strong>{hint && <em className="stat-hint">{hint}</em>}</div>
    </div>
  )
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return <div className="empty"><BarChart3 /><strong>{title}</strong><span>{text}</span>{action}</div>
}

export function Ring({ value, max, label, sub, size = 132, color }: { value: number; max: number; label: string; sub?: string; size?: number; color?: string }) {
  const { t } = useI18n()
  const pct = max > 0 ? Math.min(1, value / max) : 0
  const over = max > 0 && value > max * 1.05
  return (
    <div className={`ring${over ? ' over' : ''}`} style={{ '--p': `${pct * 360}deg`, '--size': `${size}px`, '--c': color } as CSSProperties} role="img" aria-label={`${label}: ${Math.round(value)} of ${Math.round(max)}`}>
      <div><strong>{Math.round(value).toLocaleString()}</strong><span>{sub ?? t('of {n}', { n: Math.round(max).toLocaleString() })}</span><small>{label}</small></div>
    </div>
  )
}

export function MacroBar({ label, value, target, unit = 'g', color }: { label: string; value: number; target: number; unit?: string; color: string }) {
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0
  return (
    <div className="macro-bar">
      <div><span>{label}</span><strong>{Math.round(value)}<small> / {Math.round(target)} {unit}</small></strong></div>
      <i><b style={{ width: `${pct}%`, background: color }} /></i>
    </div>
  )
}

export function Modal({ title, onClose, children, wide }: PropsWithChildren<{ title: string; onClose: () => void; wide?: boolean }>) {
  const { t } = useI18n()
  const id = useId()
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose }, [onClose])
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const focusable = () => [...dialog.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]')].filter(el => el.tabIndex >= 0 && !el.matches(':disabled, [aria-hidden="true"]') && el.getClientRects().length > 0)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); closeRef.current(); return }
      if (e.key !== 'Tab') return
      const items = focusable()
      const first = items[0], last = items[items.length - 1]
      if (!first) { e.preventDefault(); dialog.focus(); return }
      if (e.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialog.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
      if (previous?.isConnected) previous.focus()
    }
  }, [])
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id} ref={ref} tabIndex={-1}>
        <div className="modal-head"><h2 id={id}>{title}</h2><button className="icon-button" onClick={onClose} aria-label={t('Close')}><X /></button></div>
        {children}
      </div>
    </div>
  )
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button type="button" key={o.value} role="radio" aria-checked={value === o.value} className={value === o.value ? 'active' : ''} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="toggle-row">
      <span>{label}{hint && <small className="toggle-hint">{hint}</small>}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <i />
    </label>
  )
}

/** Simple responsive SVG line chart with an optional second (smoothed) series. */
export function LineChart({ points, smooth, height = 180, format }: { points: { x: string; y: number }[]; smooth?: number[]; height?: number; format: (v: number) => string }) {
  if (points.length < 2) return null
  const w = 600
  const pad = { l: 44, r: 12, t: 12, b: 24 }
  const ys = [...points.map((p) => p.y), ...(smooth ?? [])]
  let min = Math.min(...ys)
  let max = Math.max(...ys)
  if (max - min < 1) { min -= 0.5; max += 0.5 }
  const sx = (i: number) => pad.l + (i / (points.length - 1)) * (w - pad.l - pad.r)
  const sy = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (height - pad.t - pad.b)
  const path = (vals: number[]) => vals.map((v, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(' ')
  const ticks = [min, (min + max) / 2, max]
  const labelIdx = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])]
  return (
    <svg className="line-chart" viewBox={`0 0 ${w} ${height}`} role="img" aria-label="Trend chart" preserveAspectRatio="none">
      {ticks.map((t) => <g key={t}><line x1={pad.l} x2={w - pad.r} y1={sy(t)} y2={sy(t)} className="grid" /><text x={pad.l - 6} y={sy(t) + 4} textAnchor="end">{format(t)}</text></g>)}
      <path d={path(points.map((p) => p.y))} className="raw" />
      {points.map((p, i) => <circle key={i} cx={sx(i)} cy={sy(p.y)} r={3} className="dot" />)}
      {smooth && <path d={path(smooth)} className="smooth" />}
      {labelIdx.map((i) => <text key={i} x={sx(i)} y={height - 6} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}>{points[i].x}</text>)}
    </svg>
  )
}

export function Bars({ data, height = 150, format }: { data: { label: string; value: number; highlight?: boolean }[]; height?: number; format?: (v: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <div className="chart" style={{ height: height + 40 }}>
      {data.map((d, i) => (
        <div className="chart-column" key={i} title={format ? format(d.value) : String(d.value)}>
          <small className="bar-value">{d.value ? (format ? format(d.value) : d.value) : ''}</small>
          <div className={`chart-bar${d.highlight ? ' highlight' : ''}`} style={{ height: `${Math.max(d.value ? 8 : 2, (d.value / max) * height)}px` }} />
          <span>{d.label}</span>
        </div>
      ))}
    </div>
  )
}
