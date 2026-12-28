import { useState } from 'react'
import { Camera, RefreshCw } from 'lucide-react'
import { useStore } from '../../storeContext'
import { useI18n } from '../../i18n'
import { api, type LabelReading } from '../../lib/api'
import { confirmAiRequest } from '../../lib/aiConsent'
import { isQuotaError } from '../../lib/pro'
import { toJpegDataUrl } from '../../lib/photo'

/**
 * "Read the label with a photo": the AI reads a nutrition facts panel and returns per-100 g values,
 * so a product missing from the barcode database can be added without typing (FIT-PEER-07).
 * Renders nothing when photo recognition is off on the server.
 */
export function LabelPhotoButton({ token, onRead }: { token: string; onRead: (label: LabelReading) => void }) {
  const { ai, showUpgrade, refreshAccount } = useStore()
  const { t, lang } = useI18n()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!ai.vision) return null

  const pick = async (file?: File) => {
    if (!file) return
    if (!confirmAiRequest(lang, 'photo')) return
    setError('')
    setBusy(true)
    try {
      // Small print needs more pixels than a meal photo.
      const image = await toJpegDataUrl(file, 1600)
      const res = await api.aiLabel(token, image, lang)
      onRead(res.label)
    } catch (err) {
      if (isQuotaError(err)) showUpgrade(t((err as Error).message))
      else setError(t((err as Error).message || 'Could not read that image.'))
    } finally {
      setBusy(false)
      void refreshAccount()
    }
  }

  return (
    <div className="label-photo">
      <label className={`label-photo-cta${busy ? ' busy' : ''}`} aria-busy={busy}>
        <span className="label-photo-icon" aria-hidden="true">{busy ? <RefreshCw className="spin" size={20} /> : <Camera size={20} />}</span>
        <span>
          <strong>{busy ? t('Reading the label…') : t('Read the label with a photo')}</strong>
          <small>{t('AI fills in the per 100 g numbers. Check them before saving.')}</small>
        </span>
        <input type="file" accept="image/*" capture="environment" hidden disabled={busy} aria-label={t('Photo of the nutrition label')} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
      </label>
      {error && <p className="form-note warn" role="alert">{error}</p>}
    </div>
  )
}
