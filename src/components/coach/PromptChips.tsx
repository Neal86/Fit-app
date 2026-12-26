import { useI18n } from '../../i18n'

export function PromptChips({ prompts, onPick, disabled }: { prompts: readonly string[]; onPick: (prompt: string) => void; disabled?: boolean }) {
  const { t } = useI18n()
  return (
    <div className="coach-chips" role="group" aria-label={t('Suggested prompts')}>
      {prompts.map((prompt) => (
        <button type="button" key={prompt} className="coach-chip" disabled={disabled} onClick={() => onPick(t(prompt))}>
          {t(prompt)}
        </button>
      ))}
    </div>
  )
}
