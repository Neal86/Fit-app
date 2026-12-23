const shared = {
  className: 'lp-step-svg',
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
}

export function GoalStepIcon() {
  return (
    <svg {...shared}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <path d="M12 2.5v3M21.5 12h-3" />
    </svg>
  )
}

export function PlanStepIcon() {
  return (
    <svg {...shared}>
      <rect x="3.5" y="4.5" width="17" height="16" rx="4" />
      <path d="M3.5 9.5h17M8 3v3M16 3v3" />
      <path d="M8 14.5h3M8 17h6" />
      <circle cx="15.8" cy="14.6" r="1.7" />
    </svg>
  )
}

export function CoachStepIcon() {
  return (
    <svg {...shared}>
      <path d="M4 5.5h16v10.2H9.2L4 19.5z" />
      <path d="M8 9.5h8M8 12.5h5" />
      <path d="M18 16.5l2.2 2.2M20.2 16.5L18 18.7" />
    </svg>
  )
}
