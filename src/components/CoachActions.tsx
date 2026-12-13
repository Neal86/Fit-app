import { Link } from 'react-router-dom'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { dailyActions,adaptWorkout } from '../lib/daily'
import { today } from '../lib/dates'
import { SectionTitle } from './ui'
export function CoachActions(){
 const {state}=useStore();const {lang}=useI18n();const zh=lang==='zh'
 const a=dailyActions(state,today()),minutes=a.restart?20:Math.min(30,state.profile.sessionMinutes),w=a.workout&&adaptWorkout(a.workout,state.profile,minutes,state.profile.equipment)
 return <section className="panel coach-action-center"><SectionTitle title={zh?'下一步行动':'Next best actions'} subtitle={zh?'基于你的记录计算，可离线使用；不自动修改计划。':'Calculated from your logs, available offline. Your plan is not changed automatically.'}/><div className="coach-action-grid">
 {!a.done&&w&&w.exercises.length>0&&<article><h3>{zh?'短时训练预览':'Short workout preview'}</h3><p>{zh?'按当前器械和时间调整，保留原周计划。':'Adapt to your equipment and time without changing the weekly plan.'}</p><Link className="primary-button" to={'/train/'+w.id+'?minutes='+minutes+'&equipment='+state.profile.equipment}>{zh?'预览训练':'Preview workout'} · {w.duration} min</Link></article>}
 <article><h3>{zh?'下一餐':'Next meal'}</h3><p>{zh?'今日剩余蛋白质':'Protein remaining'}: {a.proteinLeft} g</p><Link className="secondary-button" to="/nutrition" state={{add:'search'}}>{zh?'选择食物':'Choose foods'}</Link></article>
 <article><h3>{zh?'恢复与习惯':'Recovery & habits'}</h3><p>{zh?'查看每周记录或与好友一起坚持。':'Review your week or build habits with friends.'}</p><Link className="secondary-button" to="/review">{zh?'每周回顾':'Weekly review'}</Link> <Link className="secondary-button" to="/family">{zh?'好友空间':'Shared space'}</Link></article></div></section>
}
