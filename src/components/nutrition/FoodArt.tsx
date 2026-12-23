export function BowlArt({ label, className = 'fv-art' }: { label: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 140 110" role="img" aria-label={label}>
      <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 52h96c-1 25-19 42-48 42S23 77 22 52Z" />
        <path d="M22 52c0-6 5-10 10-10h76c5 0 10 4 10 10" />
        <path d="M12 52h116" />
        <path d="M52 34c-6-7 5-11 0-19" />
        <path d="M70 32c-6-7 5-11 0-19" />
        <path d="M88 34c-6-7 5-11 0-19" />
        <path d="M100 27c8-7 16-4 19 2-8 4-14 3-19-2Z" />
        <path d="M40 70c14 9 46 9 60 0" opacity=".55" />
      </g>
      <circle cx="103" cy="24" r="2.5" fill="currentColor" opacity=".55" />
      <circle cx="34" cy="38" r="2" fill="currentColor" opacity=".4" />
    </svg>
  )
}
