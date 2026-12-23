import type { ReactNode } from 'react'
import { RefreshCw } from 'lucide-react'
import { renderText } from '../RichText'
import { CoachAvatar } from './CoachAvatar'

export type ChatBubbleRole = 'user' | 'assistant' | 'error'

type ChatBubbleProps = {
  role: ChatBubbleRole
  content?: string
  time?: string
  dateTime?: string
  timeTitle?: string
  actions?: ReactNode
  children?: ReactNode
  onRetry?: () => void
  retryLabel?: string
  retryDisabled?: boolean
}

export function ChatBubble({ role, content, time, dateTime, timeTitle, actions, children, onRetry, retryLabel, retryDisabled }: ChatBubbleProps) {
  const isUser = role === 'user'
  return (
    <div className={`coach-row ${isUser ? 'user' : 'coach'}`}>
      {!isUser && <CoachAvatar className="coach-row-avatar" size={32} />}
      <div className={`coach-bubble ${role}`} role={role === 'error' ? 'alert' : undefined}>
        {content !== undefined && (isUser ? content : renderText(content))}
        {children}
        {actions && <div className="chat-actions coach-bubble-actions">{actions}</div>}
        {onRetry && retryLabel && (
          <button type="button" className="coach-retry" onClick={onRetry} disabled={retryDisabled}>
            <RefreshCw size={15} aria-hidden="true" />
            {retryLabel}
          </button>
        )}
        {time && <time className="coach-time" dateTime={dateTime} title={timeTitle}>{time}</time>}
      </div>
    </div>
  )
}
