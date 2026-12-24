import { Sparkles } from 'lucide-react'
import { useI18n } from '../../i18n'
import { CoachGlance } from './CoachGlance'
import { PromptChips } from './PromptChips'

type CoachThreadFillProps = {
  prompts: readonly string[]
  onPick: (prompt: string) => void
  disabled?: boolean
}

/** Fills an empty chat thread with today's snapshot and suggested questions. */
export function CoachThreadFill({ prompts, onPick, disabled }: CoachThreadFillProps) {
  const { t } = useI18n()
  return (
    <div className="coach-thread-fill">
      <CoachGlance />
      <div className="coach-thread-suggestions">
        <span className="coach-thread-label">
          <Sparkles size={13} aria-hidden="true" />
          {t('Suggested questions')}
        </span>
        <PromptChips prompts={prompts} onPick={onPick} disabled={disabled} />
      </div>
    </div>
  )
}
