import type { ActivityLevel, Equipment, Goal } from '../../types'

/** OkiFit hand-drawn illustration palette. */
const INK = '#10362E'
const MINT = '#DBF2E8'
const ACCENT = '#F6BC86'
const PAPER = '#FFFFFF'

const base = { 'aria-hidden': true, focusable: false } as const

export function GoalArt() {
  return (
    <svg viewBox="0 0 200 200" className="ob-svg" {...base}>
      <circle cx="166" cy="36" r="12" fill={ACCENT} stroke={INK} strokeWidth="3" />
      <path d="M166 15v7M166 50v7M143 36h7M182 36h7" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M18 174c38-10 94 10 164-4" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M28 186c48-10 102 6 150-6" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" opacity=".45" />
      <path d="M137 174V56" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <path d="M137 58V44h18l-6 7 6 7z" fill={ACCENT} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="94" y="68" width="86" height="26" rx="9" fill={MINT} stroke={INK} strokeWidth="3" />
      <path d="M104 81h44M148 81l-9-6M148 81l-9 6" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="78" y="104" width="72" height="25" rx="9" fill={PAPER} stroke={INK} strokeWidth="3" />
      <path d="M126 116H90M90 116l8-6M90 116l8 6" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M45 101c5-4 12-5 18-3l1 34c-6 4-13 4-19 0z" fill={ACCENT} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M56 96c9-7 22-6 30 1l4 37c-11 9-29 9-40 0z" fill={MINT} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="70" cy="76" r="14" fill={MINT} stroke={INK} strokeWidth="3" />
      <path d="M56 76c0-12 11-20 23-15 5 2 8 7 7 13-8-5-20-4-30 2z" fill={INK} stroke={INK} strokeWidth="2" />
      <path d="M84 104c11-4 22-8 33-12" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <circle cx="119" cy="91" r="3.5" fill={MINT} stroke={INK} strokeWidth="2" />
      <path d="M55 105c-7 6-9 14-7 22" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <path d="M62 133l-8 32" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <path d="M76 133l6 32" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="53" cy="170" rx="9" ry="4.5" fill={ACCENT} stroke={INK} strokeWidth="2.5" />
      <ellipse cx="83" cy="170" rx="9" ry="4.5" fill={ACCENT} stroke={INK} strokeWidth="2.5" />
    </svg>
  )
}

export function AboutArt() {
  return (
    <svg viewBox="0 0 200 200" className="ob-svg" {...base}>
      <rect x="148" y="24" width="24" height="150" rx="8" fill={PAPER} stroke={INK} strokeWidth="3" />
      <path d="M156 40h8M156 57h12M156 74h8M156 91h12M156 108h8M156 125h12M156 142h8M156 159h12" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M22 176c42 7 112 7 158 0" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <rect x="52" y="156" width="86" height="22" rx="9" fill={MINT} stroke={INK} strokeWidth="3" />
      <circle cx="95" cy="167" r="6" fill={PAPER} stroke={INK} strokeWidth="2.5" />
      <path d="M95 167l4-4" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M66 122h15l-4 36H65z" fill={MINT} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M92 122h15l1 36H95z" fill={MINT} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M58 84c11-10 42-10 53 0l6 42c-14 12-50 12-65 0z" fill={MINT} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M56 117c19 13 44 13 62 0" fill="none" stroke={INK} strokeWidth="10" strokeLinecap="round" />
      <path d="M56 117c19 13 44 13 62 0" fill="none" stroke={ACCENT} strokeWidth="6" strokeLinecap="round" />
      <path d="M70 119l1 6M82 122l1 6M94 122l1 6M106 119l1 6" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M59 92c-8 10-10 22-8 34M110 92c10 6 16 16 16 28" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <circle cx="84" cy="62" r="18" fill={MINT} stroke={INK} strokeWidth="3" />
      <path d="M67 58c0-14 14-24 28-18 8 3 11 11 9 19-6-8-18-11-30-6-3 1-6 3-7 5z" fill={INK} stroke={INK} strokeWidth="2" />
      <circle cx="103" cy="42" r="7" fill={INK} />
      <path d="M132 94c4-5 11-2 9 4-1 3-6 6-9 8-3-2-8-5-9-8-2-6 5-9 9-4z" fill={ACCENT} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  )
}

export function RhythmArt() {
  const cells = [1, 3, 5, 8, 11]
  return (
    <svg viewBox="0 0 200 200" className="ob-svg" {...base}>
      <rect x="34" y="34" width="124" height="112" rx="16" fill={PAPER} stroke={INK} strokeWidth="3" />
      <path d="M34 62h124" fill="none" stroke={INK} strokeWidth="3" />
      <path d="M58 26v16M134 26v16" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      {Array.from({ length: 14 }, (_, i) => {
        const col = i % 7
        const row = Math.floor(i / 7)
        const x = 44 + col * 16
        const y = 72 + row * 30
        const active = cells.includes(i)
        return (
          <g key={i}>
            <rect x={x} y={y} width="12" height="20" rx="4" fill={active ? (i === 3 || i === 11 ? ACCENT : MINT) : 'none'} stroke={INK} strokeWidth="2" />
            {active && <path d={`M${x + 3} ${y + 10}l2.5 2.5 4-5`} fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />}
          </g>
        )
      })}
      <g transform="rotate(-12 140 154)">
        <path d="M104 154h68" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        <rect x="94" y="140" width="12" height="28" rx="4" fill={MINT} stroke={INK} strokeWidth="3" />
        <rect x="170" y="140" width="12" height="28" rx="4" fill={MINT} stroke={INK} strokeWidth="3" />
        <rect x="106" y="144" width="7" height="20" rx="3" fill={PAPER} stroke={INK} strokeWidth="2.5" />
        <rect x="163" y="144" width="7" height="20" rx="3" fill={PAPER} stroke={INK} strokeWidth="2.5" />
        <path d="M124 154h28" fill="none" stroke={ACCENT} strokeWidth="4" strokeLinecap="round" />
      </g>
      <path d="M168 38l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill={ACCENT} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}

export function ActivityArt() {
  return (
    <svg viewBox="0 0 200 200" className="ob-svg" {...base}>
      <circle cx="160" cy="38" r="14" fill={ACCENT} stroke={INK} strokeWidth="3" />
      <path d="M160 15v8M160 53v8M137 38h8M175 38h8" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M18 178c40-12 110 8 164-6" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <circle cx="76" cy="52" r="16" fill={MINT} stroke={INK} strokeWidth="3" />
      <path d="M60 49c0-12 10-20 21-17 8 2 12 9 11 16-7-6-20-5-32 1z" fill={INK} stroke={INK} strokeWidth="2" />
      <circle cx="92" cy="34" r="6" fill={INK} />
      <path d="M62 70c9-6 23-6 32 0l6 36c-11 9-33 9-44 0z" fill={MINT} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M92 82c10 4 17 10 19 18" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <circle cx="115" cy="105" r="10" fill={ACCENT} stroke={INK} strokeWidth="3" />
      <path d="M115 95c2-5 6-6 9-4-2 4-5 6-9 4z" fill={MINT} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M62 82c-8 8-10 18-8 28" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <path d="M74 106l-12 30-16 18" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <path d="M88 106l10 28 16 16" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <path d="M40 158l14 2M108 152l14 4" fill="none" stroke={ACCENT} strokeWidth="6" strokeLinecap="round" />
      <path d="M122 152h64c-2 16-14 27-32 27s-30-11-32-27z" fill={PAPER} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M132 150c4-8 10-10 16-5 3-7 10-8 15-3 4-3 9-2 12 3" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="139" cy="145" r="5" fill={ACCENT} stroke={INK} strokeWidth="2" />
      <path d="M148 132c0-4 4-4 4-8M160 130c0-4 4-4 4-8" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

export function PlanArt() {
  return (
    <svg viewBox="0 0 200 200" className="ob-svg" {...base}>
      <path d="M30 36l6 8M62 24l2 10M98 20l8 5M164 32l6 7M176 56l8 2" fill="none" stroke={ACCENT} strokeWidth="4" strokeLinecap="round" />
      <circle cx="46" cy="56" r="4" fill={MINT} stroke={INK} strokeWidth="2" />
      <circle cx="116" cy="38" r="3.5" fill={ACCENT} stroke={INK} strokeWidth="2" />
      <path d="M22 176c42-10 118 8 160-6" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M60 94c-12-8-18-20-17-32" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <path d="M94 94c12-8 18-20 17-32" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <circle cx="42" cy="60" r="4.5" fill={MINT} stroke={INK} strokeWidth="2.5" />
      <circle cx="112" cy="60" r="4.5" fill={MINT} stroke={INK} strokeWidth="2.5" />
      <circle cx="78" cy="78" r="18" fill={MINT} stroke={INK} strokeWidth="3" />
      <path d="M61 74c0-13 13-22 26-17 7 3 10 10 9 17-6-7-17-10-28-5-3 1-5 3-7 5z" fill={INK} stroke={INK} strokeWidth="2" />
      <path d="M62 98c9-6 23-6 32 0l4 38c-10 8-30 8-40 0z" fill={MINT} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M68 136l-8 32M96 136l8 32" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <path d="M50 168h16M102 168h16" fill="none" stroke={ACCENT} strokeWidth="7" strokeLinecap="round" />
      <g transform="rotate(4 152 108)">
        <rect x="122" y="64" width="60" height="86" rx="12" fill={PAPER} stroke={INK} strokeWidth="3" />
        <path d="M132 84l4 4 7-8M148 84h22" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M132 102l4 4 7-8M148 102h18" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M132 120l4 4 7-8M148 120h20" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="130" y="132" width="8" height="10" rx="2" fill={ACCENT} stroke={INK} strokeWidth="2" />
        <rect x="142" y="128" width="8" height="14" rx="2" fill={MINT} stroke={INK} strokeWidth="2" />
        <rect x="154" y="124" width="8" height="18" rx="2" fill={MINT} stroke={INK} strokeWidth="2" />
      </g>
    </svg>
  )
}

export function GoalIcon({ goal }: { goal: Goal }) {
  if (goal === 'Lose fat') {
    return (
      <svg viewBox="0 0 48 48" className="ob-svg" {...base}>
        <rect x="8" y="12" width="32" height="27" rx="9" fill={MINT} stroke={INK} strokeWidth="2.5" />
        <circle cx="24" cy="25" r="6.5" fill={PAPER} stroke={INK} strokeWidth="2.5" />
        <path d="M24 25l4-4" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M19 34h10" fill="none" stroke={ACCENT} strokeWidth="3" strokeLinecap="round" />
        <path d="M24 8v4M14 18l3 2M34 18l-3 2" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    )
  }
  if (goal === 'Build muscle') {
    return (
      <svg viewBox="0 0 48 48" className="ob-svg" {...base}>
        <path d="M12 26h24" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        <rect x="6" y="17" width="7" height="18" rx="2.5" fill={MINT} stroke={INK} strokeWidth="2.5" />
        <rect x="35" y="17" width="7" height="18" rx="2.5" fill={MINT} stroke={INK} strokeWidth="2.5" />
        <rect x="13" y="21" width="4" height="10" rx="1.5" fill={PAPER} stroke={INK} strokeWidth="2" />
        <rect x="31" y="21" width="4" height="10" rx="1.5" fill={PAPER} stroke={INK} strokeWidth="2" />
        <path d="M24 6l2 4 4 1-4 2-2 4-2-4-4-2 4-1z" fill={ACCENT} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      </svg>
    )
  }
  if (goal === 'Improve endurance') {
    return (
      <svg viewBox="0 0 48 48" className="ob-svg" {...base}>
        <rect x="20" y="5" width="8" height="5" rx="2" fill={MINT} stroke={INK} strokeWidth="2.5" />
        <path d="M24 10v4" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="24" cy="27" r="14" fill={MINT} stroke={INK} strokeWidth="2.5" />
        <path d="M24 27V18M24 27l6 4" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="24" cy="27" r="2.5" fill={ACCENT} stroke={INK} strokeWidth="2" />
        <path d="M34 12l4 4" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 48 48" className="ob-svg" {...base}>
      <circle cx="35" cy="11" r="5" fill={ACCENT} stroke={INK} strokeWidth="2.5" />
      <circle cx="18" cy="11" r="5" fill={MINT} stroke={INK} strokeWidth="2.5" />
      <path d="M18 16l-2 13 7 4" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 29l-5 11M23 33l3 11" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
      <path d="M17 21l10 3" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
      <path d="M8 45h32" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

export function EquipmentIcon({ equipment }: { equipment: Equipment }) {
  if (equipment === 'gym') {
    return (
      <svg viewBox="0 0 48 48" className="ob-svg" {...base}>
        <path d="M8 24h32" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        <rect x="10" y="14" width="6" height="20" rx="2" fill={MINT} stroke={INK} strokeWidth="2.5" />
        <rect x="32" y="14" width="6" height="20" rx="2" fill={MINT} stroke={INK} strokeWidth="2.5" />
        <rect x="4" y="18" width="4" height="12" rx="1.5" fill={PAPER} stroke={INK} strokeWidth="2" />
        <rect x="40" y="18" width="4" height="12" rx="1.5" fill={PAPER} stroke={INK} strokeWidth="2" />
        <path d="M19 24h10" fill="none" stroke={ACCENT} strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    )
  }
  if (equipment === 'dumbbells') {
    return (
      <svg viewBox="0 0 48 48" className="ob-svg" {...base}>
        <g transform="rotate(-20 24 24)">
          <path d="M13 24h22" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <rect x="7" y="16" width="7" height="16" rx="2.5" fill={MINT} stroke={INK} strokeWidth="2.5" />
          <rect x="34" y="16" width="7" height="16" rx="2.5" fill={MINT} stroke={INK} strokeWidth="2.5" />
          <rect x="14" y="20" width="4" height="8" rx="1.5" fill={PAPER} stroke={INK} strokeWidth="2" />
          <rect x="30" y="20" width="4" height="8" rx="1.5" fill={PAPER} stroke={INK} strokeWidth="2" />
          <path d="M21 24h6" fill="none" stroke={ACCENT} strokeWidth="3.5" strokeLinecap="round" />
        </g>
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 48 48" className="ob-svg" {...base}>
      <rect x="6" y="35" width="36" height="6" rx="3" fill={ACCENT} stroke={INK} strokeWidth="2.5" />
      <circle cx="13" cy="19" r="5" fill={MINT} stroke={INK} strokeWidth="2.5" />
      <path d="M18 23l16 7 6 2" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22 25l-1 10M31 29l-1 6" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  )
}

export function ActivityIcon({ level }: { level: ActivityLevel }) {
  if (level === 'sedentary') {
    return (
      <svg viewBox="0 0 48 48" className="ob-svg" {...base}>
        <path d="M10 34V24M38 34V24" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        <path d="M12 25c0-4 3-6 6-6h12c3 0 6 2 6 6v5H12z" fill={PAPER} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <rect x="7" y="29" width="34" height="7" rx="3" fill={MINT} stroke={INK} strokeWidth="2.5" />
        <rect x="18" y="13" width="13" height="9" rx="2" fill={ACCENT} stroke={INK} strokeWidth="2" />
      </svg>
    )
  }
  if (level === 'light') {
    return (
      <svg viewBox="0 0 48 48" className="ob-svg" {...base}>
        <circle cx="21" cy="10" r="4.5" fill={MINT} stroke={INK} strokeWidth="2.5" />
        <path d="M21 15l-1 12" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        <path d="M20 27l-7 12M22 27l6 12" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        <path d="M20 19l-7 5M22 19l7 4" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        <path d="M36 12c2 3 2 8 0 11" fill="none" stroke={ACCENT} strokeWidth="3" strokeLinecap="round" />
      </svg>
    )
  }
  if (level === 'moderate') {
    return (
      <svg viewBox="0 0 48 48" className="ob-svg" {...base}>
        <circle cx="22" cy="9" r="4.5" fill={MINT} stroke={INK} strokeWidth="2.5" />
        <path d="M22 14v15" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        <path d="M22 29l-5 12M22 29l5 12" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        <path d="M22 18l-8 3M22 18l8 3" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        <path d="M8 43h32" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="38" cy="11" r="5" fill={ACCENT} stroke={INK} strokeWidth="2" />
        <path d="M38 11v-4M38 11l3 2" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 48 48" className="ob-svg" {...base}>
      <circle cx="17" cy="10" r="4.5" fill={MINT} stroke={INK} strokeWidth="2.5" />
      <path d="M17 15v13" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <path d="M17 28l-5 13M17 28l6 13" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M17 19l-5 6M17 19l5 6" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <rect x="22" y="16" width="18" height="15" rx="3" fill={ACCENT} stroke={INK} strokeWidth="2.5" />
      <path d="M29 17v13M35 17v13" fill="none" stroke={INK} strokeWidth="1.6" opacity=".5" />
    </svg>
  )
}
