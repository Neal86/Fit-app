import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { api, type SocialResult } from '../lib/api'
import { achievements } from '../lib/social'
import { publicAppUrl, shareText } from '../lib/share'

export default function Community() {
  const { state, session, notify, syncNow, syncStatus } = useStore()
  const { t } = useI18n()
  const [data, setData] = useState<SocialResult>()
  const [nickname, setNickname] = useState('')
  const [opted, setOpted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    if (!session) return
    const value = await api.social(session.token)
    setData(value); setNickname(value.nickname); setOpted(value.optedIn)
  }, [session])
  useEffect(() => { setData(undefined); void load().catch(e => setError(e.message)) }, [load])
  const share = async (text: string, url?: string) => {
    try { const result = await shareText('OkiFit', text, url); if (result === 'copied') notify(t('Share text copied')) } catch { setError(t('Sharing is unavailable. Copy the link below.')) }
  }
  const save = async () => {
    if (!session) return
    setBusy(true); setError('')
    try { await api.saveSocial(session.token, nickname, opted); await syncNow(); await load(); notify(t('Saved')) } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  const invite = `${publicAppUrl}/?ref=${data?.inviteCode ?? ''}`
  return <section className="community-page">
    <h1>{t('Achievements & friends')}</h1>
    <p>{t('Celebrate your progress and build consistency with friends.')}</p>
    <Link className="primary-button" to="/progress">{t('Weight, BMI & body fat achievement cards')}</Link>
    <Link className="primary-button" to="/challenges">{t('Free friend challenges')}</Link>
    <Link className="secondary-button" to="/family">{t('Shared challenges')}</Link>
    <div className="achievement-grid">{achievements(state.logs).map(a => <article className="panel" key={a.goal}>
      <h2>{a.unlocked ? '🏅' : '○'} {t('{n} workouts', { n: a.goal })}</h2>
      <progress value={a.count} max={a.goal} aria-label={`${a.count}/${a.goal}`} />
      <p>{a.count} / {a.goal}</p>
      {a.unlocked && <button className="secondary-button" onClick={() => void share(t('I reached {n} workouts on OkiFit! Join me.', { n: a.goal }))}>{t('Share achievement')}</button>}
    </article>)}</div>
    {!session ? <div className="panel"><p>{t('Sign in to invite friends and opt into the weekly leaderboard.')}</p><Link to="/profile">{t('Sign in or create an account')}</Link></div> : <>
      <div className="panel"><h2>{t('Invite friends')}</h2>
        {data && <><p>{t('{n} friends have signed up with your link.', { n: data.invited })}</p><input aria-label={t('Invitation link')} readOnly value={invite} onFocus={e => e.target.select()} /><button className="primary-button" onClick={() => void share(t('Join me on OkiFit to track training and nutrition.'), invite)}>{t('Share invitation')}</button></>}
      </div>
      <div className="panel"><h2>{t('Weekly consistency')}</h2>
        <p>{t('Opt in to publish your nickname and training days. Weeks start Monday UTC; one point per day. Rest matters too. These are self-reported synced records, not verified athletic results.')}</p>
        {data && <form onSubmit={e => { e.preventDefault(); void save() }}><label>{t('Public nickname (avoid your real name or email)')}<input maxLength={30} value={nickname} onChange={e => setNickname(e.target.value)} required={opted} /></label><label><input type="checkbox" checked={opted} onChange={e => setOpted(e.target.checked)} />{t('Show me on the public leaderboard')}</label><button className="primary-button" disabled={busy}>{busy ? t('Saving…') : t('Save & refresh')}</button></form>}
        {syncStatus === 'error' || syncStatus === 'offline' ? <p role="status">{t('Cloud sync has not succeeded; rankings may be outdated.')}</p> : null}
        {data && <><p>{t('Week of: ')}{data.leaderboard.week}</p><ol className="leaderboard">{data.leaderboard.entries.map((r,i) => <li key={i}><strong>#{r.rank} {r.nickname}{r.self ? t(' (you)') : ''}</strong><span>{r.days} {t('days')}</span></li>)}</ol>{!data.leaderboard.entries.length && <p>{t('No public workout records this week yet.')}</p>}{data.leaderboard.mine && <p>{t('My rank: ')}#{data.leaderboard.mine.rank}</p>}</>}
      </div>
    </>}
    {error && <p role="alert" className="form-note warn">{error}</p>}
    <p><a href={publicAppUrl}>{publicAppUrl}</a></p>
  </section>
}
