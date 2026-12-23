export function GoalArt() {
  return (
    <svg className="lp-ill" viewBox="0 0 320 140" aria-hidden="true" focusable="false">
      <rect className="lp-ill-bg" x="4" y="4" width="312" height="132" rx="24" />
      <circle className="lp-ill-line" cx="112" cy="70" r="44" strokeWidth="5" />
      <circle className="lp-ill-line" cx="112" cy="70" r="26" strokeWidth="5" />
      <circle className="lp-ill-accent" cx="112" cy="70" r="9" />
      <path className="lp-ill-line" strokeWidth="5" d="M214 70 H172" />
      <path className="lp-ill-line" strokeWidth="5" d="M190 52 L172 70 L190 88" />
      <rect className="lp-ill-card" x="230" y="88" width="64" height="34" rx="11" strokeWidth="4" />
      <path className="lp-ill-line" strokeWidth="4" d="M246 105 L254 113 L276 95" />
      <circle className="lp-ill-accent" cx="234" cy="32" r="7" />
      <path className="lp-ill-line" strokeWidth="4" d="M46 34 H82 M46 48 H68" />
    </svg>
  )
}

export function PlanArt() {
  return (
    <svg className="lp-ill" viewBox="0 0 320 140" aria-hidden="true" focusable="false">
      <rect className="lp-ill-bg" x="4" y="4" width="312" height="132" rx="24" />
      <rect className="lp-ill-card" x="74" y="20" width="172" height="104" rx="16" strokeWidth="4" />
      <path className="lp-ill-line" strokeWidth="4" d="M74 46 H246" />
      <path className="lp-ill-line" strokeWidth="4" d="M108 12 V28 M212 12 V28" />
      {[0, 1, 2, 3].map((col) => (
        <rect key={`a-${col}`} className={col < 3 ? 'lp-ill-accent' : 'lp-ill-card'} x={100 + col * 32} y={58} width="24" height="24" rx="7" strokeWidth={col < 3 ? 0 : 3} />
      ))}
      {[0, 1, 2, 3].map((col) => (
        <rect key={`b-${col}`} className={col === 0 ? 'lp-ill-accent' : 'lp-ill-card'} x={100 + col * 32} y={90} width="24" height="24" rx="7" strokeWidth={col === 0 ? 0 : 3} />
      ))}
      <circle className="lp-ill-card" cx="256" cy="42" r="21" strokeWidth="4" />
      <path className="lp-ill-line" strokeWidth="4" d="M256 42 V30 M256 42 L265 47" />
      <path className="lp-ill-ink" d="M40 92 L46 74 L52 92 L70 98 L52 104 L46 122 L40 104 L22 98 Z" />
    </svg>
  )
}

export function AdaptArt() {
  return (
    <svg className="lp-ill" viewBox="0 0 320 140" aria-hidden="true" focusable="false">
      <rect className="lp-ill-bg" x="4" y="4" width="312" height="132" rx="24" />
      <rect className="lp-ill-card" x="58" y="16" width="116" height="108" rx="18" strokeWidth="4" />
      <rect className="lp-ill-bg" x="76" y="40" width="80" height="11" rx="5.5" />
      <rect className="lp-ill-bg" x="76" y="62" width="58" height="11" rx="5.5" />
      <rect className="lp-ill-bg" x="76" y="84" width="44" height="11" rx="5.5" />
      <circle className="lp-ill-accent" cx="146" cy="90" r="13" />
      <path className="lp-ill-line" strokeWidth="4" d="M140 90 L144 95 L153 85" />
      <path className="lp-ill-line" strokeWidth="5" d="M192 94 C240 114 284 88 252 48" />
      <path className="lp-ill-line" strokeWidth="5" d="M252 48 L234 52 M252 48 L250 66" />
      <path className="lp-ill-ink" d="M282 24 L287 38 L301 43 L287 48 L282 62 L277 48 L263 43 L277 38 Z" />
      <path className="lp-ill-accent" d="M284 100 L288 110 L298 114 L288 118 L284 128 L280 118 L270 114 L280 110 Z" />
    </svg>
  )
}
