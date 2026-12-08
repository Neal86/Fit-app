import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { Modal } from './ui'
import { useI18n } from '../i18n'
import { PRO_FEATURES } from '../lib/pro'

/** Short upgrade prompt shown where a Pro feature is hit; the full offer lives on /pro. */
export function UpgradeSheet({ reason, onClose }: { reason: string; onClose: () => void }) {
  const { t } = useI18n()
  return (
    <Modal title={t('Unlock Oaki Fit Pro')} onClose={onClose}>
      {reason && <p className="form-note warn">{reason}</p>}
      <ul className="pro-list compact">
        {PRO_FEATURES.map((f) => <li key={f.key}><Sparkles size={16} /><span><strong>{t(f.title)}</strong><small>{t(f.text)}</small></span></li>)}
      </ul>
      <div className="modal-actions">
        <button className="secondary-button" onClick={onClose}>{t('Not now')}</button>
        <Link className="primary-button" to="/pro" onClick={onClose}><Sparkles size={16} />{t('See Pro plans')}</Link>
      </div>
    </Modal>
  )
}
