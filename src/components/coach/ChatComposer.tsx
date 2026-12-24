import type { KeyboardEvent } from 'react'
import { Send } from 'lucide-react'
import { useI18n } from '../../i18n'

export function ChatComposer({ value, onChange, onSend, busy }: { value: string; onChange: (value: string) => void; onSend: () => void; busy: boolean }) {
  const { t } = useI18n()
  const submit = () => {
    if (!busy && value.trim()) onSend()
  }
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
  }
  return (
    <form className="coach-composer" onSubmit={(e) => { e.preventDefault(); submit() }}>
      <label className="coach-sr-only" htmlFor="coach-message">{t('Message your coach…')}</label>
      <textarea
        id="coach-message"
        rows={1}
        maxLength={1000}
        enterKeyHint="send"
        placeholder={t('Ask your coach… e.g. What should I eat for dinner?')}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <button type="submit" className="coach-send" disabled={busy || !value.trim()} aria-label={t('Send')}>
        <Send size={18} aria-hidden="true" />
      </button>
    </form>
  )
}
