import { CoachAvatar } from './CoachAvatar'

/** Quiet placeholder shown for the first beat while the coach settles in. */
export function FirstLoadSkeleton() {
  return (
    <div className="coach-first-load" aria-hidden="true">
      <CoachAvatar className="coach-row-avatar" size={32} />
      <div className="coach-bubble assistant coach-typing">
        <span className="coach-skeleton">
          <i />
          <i />
          <i />
        </span>
      </div>
    </div>
  )
}
