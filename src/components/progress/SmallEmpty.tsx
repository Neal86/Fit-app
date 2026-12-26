import type { ReactNode } from 'react'

export function SmallEmpty({ icon, title, text }: { icon?: ReactNode; title: string; text: string }) {
  return (
    <div className="pv-empty">
      {icon}
      <strong>{title}</strong>
      <span>{text}</span>
    </div>
  )
}
