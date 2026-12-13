import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { api, type SocialResult } from '../lib/api'
import { achievements } from '../lib/social'
import { publicAppUrl, shareText } from '../lib/share'

export default function Community() {
  const { state, session, notify, syncNow, syncStatus } = useStore()
  const { lang } = useI18n()
  const zh = lang === 'zh'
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
    try { const result = await shareText('OkiFit', text, url); if (result === 'copied') notify(zh ? '已复制分享内容' : 'Share text copied') } catch { setError(zh ? '暂时无法分享，请复制下方链接。' : 'Sharing is unavailable. Copy the link below.') }
  }
  const save = async () => {
    if (!session) return
    setBusy(true); setError('')
    try { await api.saveSocial(session.token, nickname, opted); await syncNow(); await load(); notify(zh ? '已保存' : 'Saved') } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  const invite = `${publicAppUrl}/?ref=${data?.inviteCode ?? ''}`
  return <section className="community-page">
    <h1>{zh ? '成就与好友' : 'Achievements & friends'}</h1>
    <p>{zh ? '记录每一次进步，邀请朋友一起坚持。' : 'Celebrate your progress and build consistency with friends.'}</p>
    <Link className="primary-button" to="/progress">{zh ? '体重、BMI、体脂率目标分享卡' : 'Weight, BMI & body fat achievement cards'}</Link>
    <Link className="primary-button" to="/challenges">{zh?'免费好友挑战':'Free friend challenges'}</Link>
    <Link className="secondary-button" to="/family">{zh?'好友共同挑战':'Shared challenges'}</Link>
    <div className="achievement-grid">{achievements(state.logs).map(a => <article className="panel" key={a.goal}>
      <h2>{a.unlocked ? '🏅' : '○'} {a.goal} {zh ? '次训练' : 'workouts'}</h2>
      <progress value={a.count} max={a.goal} aria-label={`${a.count}/${a.goal}`} />
      <p>{a.count} / {a.goal}</p>
      {a.unlocked && <button className="secondary-button" onClick={() => void share(zh ? `我在 OkiFit 达成了 ${a.goal} 次训练成就！一起坚持吧。` : `I reached ${a.goal} workouts on OkiFit! Join me.`)}>{zh ? '分享成就' : 'Share achievement'}</button>}
    </article>)}</div>
    {!session ? <div className="panel"><p>{zh ? '登录后可邀请好友，并自愿参加每周排行榜。' : 'Sign in to invite friends and opt into the weekly leaderboard.'}</p><Link to="/profile">{zh ? '登录或注册' : 'Sign in or create an account'}</Link></div> : <>
      <div className="panel"><h2>{zh ? '邀请好友' : 'Invite friends'}</h2>
        {data && <><p>{zh ? `已有 ${data.invited} 位好友通过链接注册。` : `${data.invited} friends have signed up with your link.`}</p><input aria-label={zh ? '邀请链接' : 'Invitation link'} readOnly value={invite} onFocus={e => e.target.select()} /><button className="primary-button" onClick={() => void share(zh ? '和我一起用 OkiFit 记录训练与饮食。' : 'Join me on OkiFit to track training and nutrition.', invite)}>{zh ? '分享邀请' : 'Share invitation'}</button></>}
      </div>
      <div className="panel"><h2>{zh ? '每周坚持榜' : 'Weekly consistency'}</h2>
        <p>{zh ? '自愿公开昵称和本周训练天数。按 UTC 周一开始；每天最多记 1 天，休息也是训练的一部分。记录来自用户自行同步，并非运动成绩认证。' : 'Opt in to publish your nickname and training days. Weeks start Monday UTC; one point per day. Rest matters too. These are self-reported synced records, not verified athletic results.'}</p>
        {data && <form onSubmit={e => { e.preventDefault(); void save() }}><label>{zh ? '公开昵称（请勿填写真实姓名或邮箱）' : 'Public nickname (avoid your real name or email)'}<input maxLength={30} value={nickname} onChange={e => setNickname(e.target.value)} required={opted} /></label><label><input type="checkbox" checked={opted} onChange={e => setOpted(e.target.checked)} />{zh ? '我愿意加入公开排行榜' : 'Show me on the public leaderboard'}</label><button className="primary-button" disabled={busy}>{busy ? (zh ? '保存中…' : 'Saving…') : (zh ? '保存并刷新' : 'Save & refresh')}</button></form>}
        {syncStatus === 'error' || syncStatus === 'offline' ? <p role="status">{zh ? '云同步尚未成功，排行榜可能不是最新。' : 'Cloud sync has not succeeded; rankings may be outdated.'}</p> : null}
        {data && <><p>{zh ? '本周开始：' : 'Week of: '}{data.leaderboard.week}</p><ol className="leaderboard">{data.leaderboard.entries.map((r,i) => <li key={i}><strong>#{r.rank} {r.nickname}{r.self ? (zh ? '（我）' : ' (you)') : ''}</strong><span>{r.days} {zh ? '天' : 'days'}</span></li>)}</ol>{!data.leaderboard.entries.length && <p>{zh ? '本周还没有公开的训练记录。' : 'No public workout records this week yet.'}</p>}{data.leaderboard.mine && <p>{zh ? '我的排名：' : 'My rank: '}#{data.leaderboard.mine.rank}</p>}</>}
      </div>
    </>}
    {error && <p role="alert" className="form-note warn">{error}</p>}
    <p><a href={publicAppUrl}>{publicAppUrl}</a></p>
  </section>
}
