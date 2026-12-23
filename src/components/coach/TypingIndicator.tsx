import { CoachAvatar } from './CoachAvatar'

export function TypingIndicator({ label, reduced = false }: { label: string; reduced?: boolean }) {
  return (
    <div className="coach-row coach">
      <CoachAvatar className="coach-row-avatar" size={32} />
      <div className={`coach-bubble assistant coach-typing${reduced ? ' reduced' : ''}`} role="status" aria-label={label}>
        {!reduced && (
          <span className="coach-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )}
        <span className="coach-typing-text">{label}</span>
        <span className="coach-skeleton" aria-hidden="true">
          <i />
          <i />
        </span>
      </div>
    </div>
  )
}
