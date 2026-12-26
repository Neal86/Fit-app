export function CoachAvatar({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <span className={`coach-avatar${className ? ` ${className}` : ''}`} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 48 48" role="presentation" focusable="false">
        <circle cx="24" cy="24" r="24" fill="var(--cc-feature)" />
        <path d="M11.5 27.5c3 5.2 7.1 7.8 12.5 7.8s9.5-2.6 12.5-7.8" fill="none" stroke="var(--cc-action)" strokeWidth="3" strokeLinecap="round" />
        <circle cx="17.5" cy="19.5" r="2.4" fill="var(--cc-accent)" />
        <circle cx="30.5" cy="19.5" r="2.4" fill="var(--cc-accent)" />
        <path d="M34 8.5l1.35 3.4 3.4 1.35-3.4 1.35L34 18l-1.35-3.4-3.4-1.35 3.4-1.35z" fill="var(--cc-accent)" />
      </svg>
    </span>
  )
}
