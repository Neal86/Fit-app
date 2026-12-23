export function HeroArt({ label }: { label: string }) {
  return (
    <svg className="pp-hero-art" viewBox="0 0 440 340" role="img" aria-label={label}>
      <rect className="pp-art-bg" x="0" y="0" width="440" height="340" rx="28" />
      <circle className="pp-art-accent-soft" cx="392" cy="52" r="40" />
      <circle className="pp-art-tint-soft" cx="28" cy="312" r="54" />

      <rect className="pp-art-card" x="44" y="32" width="198" height="276" rx="30" />
      <rect className="pp-art-line" x="123" y="45" width="40" height="6" rx="3" />

      <circle className="pp-art-action" cx="84" cy="92" r="23" />
      <circle className="pp-art-on-action" cx="84" cy="86" r="6.5" />
      <path className="pp-art-on-action" d="M72 107c2-10 22-10 24 0z" />
      <rect className="pp-art-ink-soft" x="118" y="78" width="78" height="8" rx="4" />
      <rect className="pp-art-line" x="118" y="94" width="52" height="7" rx="3.5" />

      <rect className="pp-art-bubble" x="62" y="132" width="158" height="58" rx="17" />
      <rect className="pp-art-action-mid" x="78" y="150" width="122" height="7" rx="3.5" />
      <rect className="pp-art-action-soft" x="78" y="165" width="88" height="7" rx="3.5" />

      <rect className="pp-art-action" x="98" y="200" width="122" height="44" rx="17" />
      <rect className="pp-art-on-action" x="113" y="214" width="90" height="7" rx="3.5" />
      <rect className="pp-art-on-action-soft" x="113" y="227" width="58" height="6" rx="3" />

      <circle className="pp-art-accent" cx="84" cy="274" r="5" />
      <circle className="pp-art-line" cx="102" cy="274" r="5" />
      <circle className="pp-art-line" cx="120" cy="274" r="5" />
      <rect className="pp-art-line" x="106" y="292" width="72" height="5" rx="2.5" />

      <rect className="pp-art-card pp-art-shadow" x="196" y="150" width="224" height="164" rx="24" />
      <circle className="pp-art-tint" cx="222" cy="180" r="11" />
      <path className="pp-art-action-stroke" d="M217 180l3.5 3.5 6-7" />
      <rect className="pp-art-ink-soft" x="242" y="173" width="84" height="8" rx="4" />
      <rect className="pp-art-line" x="242" y="187" width="54" height="6" rx="3" />

      <line className="pp-art-grid" x1="220" y1="224" x2="396" y2="224" />
      <line className="pp-art-grid" x1="220" y1="250" x2="396" y2="250" />
      <line className="pp-art-grid" x1="220" y1="276" x2="396" y2="276" />
      <line className="pp-art-goal" x1="220" y1="236" x2="396" y2="236" />

      <path className="pp-art-area" d="M222 280 L248 268 L272 273 L298 252 L322 256 L348 234 L384 220 L384 288 L222 288 Z" />
      <path className="pp-art-trend" d="M222 280 L248 268 L272 273 L298 252 L322 256 L348 234 L384 220" />
      <circle className="pp-art-dot" cx="222" cy="280" r="4" />
      <circle className="pp-art-dot" cx="272" cy="273" r="4" />
      <circle className="pp-art-dot" cx="322" cy="256" r="4" />
      <circle className="pp-art-dot-end" cx="384" cy="220" r="6" />

      <circle className="pp-art-action" cx="404" cy="154" r="19" />
      <path className="pp-art-check" d="M396 154l6 6 11-12" />

      <circle className="pp-art-accent" cx="408" cy="118" r="17" />
      <path className="pp-art-spark" d="M408 107l2.8 7.2L418 117l-7.2 2.8L408 127l-2.8-7.2L398 117l7.2-2.8z" />

      <path className="pp-art-spark pp-art-spark-accent" d="M390 86l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
      <path className="pp-art-spark pp-art-spark-action" d="M32 60l2.4 6 6 2.4-6 2.4L32 77l-2.4-6.2-6-2.4 6-2.4z" />
    </svg>
  )
}
