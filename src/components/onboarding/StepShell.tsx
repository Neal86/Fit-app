import type { ReactNode, RefObject } from 'react'

export function StepShell({ direction, headingRef, heading, lead, art, children }: {
  direction: 'forward' | 'back'
  headingRef: RefObject<HTMLHeadingElement>
  heading: string
  lead?: string
  art: ReactNode
  children: ReactNode
}) {
  return (
    <div className={`ob-step dir-${direction}`}>
      <div className="ob-art">{art}</div>
      <div className="ob-content">
        <h1 ref={headingRef} tabIndex={-1} className="ob-heading">{heading}</h1>
        {lead && <p className="ob-lead">{lead}</p>}
        {children}
      </div>
    </div>
  )
}
