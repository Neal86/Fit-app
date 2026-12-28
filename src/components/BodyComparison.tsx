import { useEffect, useState } from 'react'
import { useI18n } from '../i18n'
import { SectionTitle } from './ui'

export function BodyComparison() {
  const { t } = useI18n()
  const [photos, setPhotos] = useState<[File | undefined, File | undefined]>([undefined, undefined])
  const [urls, setUrls] = useState<string[]>([])
  const [error, setError] = useState('')
  const [resetKey, setResetKey] = useState(0)

  useEffect(() => {
    const next = photos.map((p) => (p ? URL.createObjectURL(p) : ''))
    setUrls(next)
    return () => next.forEach((u) => { if (u) URL.revokeObjectURL(u) })
  }, [photos])

  return (
    <section className="panel pv-card pv-compare">
      <SectionTitle
        title={t('Private photo comparison')}
        subtitle={t('Preview only on this page. Photos are not uploaded or saved by the app.')}
      />
      <div className="compare-grid">
        {[0, 1].map((i) => (
          <div key={i}>
            <label>
              {i === 0 ? t('Before') : t('Now')}
              <input
                key={resetKey}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 10 * 1024 * 1024) {
                    setError(t('Choose a JPG, PNG or WebP below 10 MB'))
                    return
                  }
                  setError('')
                  setPhotos((old) => (i === 0 ? [f, old[1]] : [old[0], f]))
                }}
              />
            </label>
            {photos[i] && urls[i] && <img src={urls[i]} alt={i === 0 ? t('Before photo') : t('Current photo')} />}
          </div>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <button
        className="secondary-button"
        onClick={() => {
          setPhotos([undefined, undefined])
          setResetKey((k) => k + 1)
          setError('')
        }}
      >
        {t('Clear previews')}
      </button>
    </section>
  )
}
