import { Link } from 'react-router-dom'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { dailyActions,adaptWorkout } from '../lib/daily'
import { today } from '../lib/dates'
import { SectionTitle } from './ui'
export function CoachActions(){
 const {state}=useStore();const {t}=useI18n()
 const a=dailyActions(state,today()),minutes=a.restart?20:Math.min(30,state.profile.sessionMinutes),w=a.workout&&adaptWorkout(a.workout,state.profile,minutes,state.profile.equipment)
 return <section className="panel coach-action-center"><SectionTitle title={t('Next best actions')} subtitle={t('Calculated from your logs, available offline. Your plan is not changed automatically.')}/><div className="coach-action-grid">
 {!a.done&&w&&w.exercises.length>0&&<article><h3>{t('Short workout preview')}</h3><p>{t('Adapt to your equipment and time without changing the weekly plan.')}</p><Link className="primary-button" to={'/train/'+w.id+'?minutes='+minutes+'&equipment='+state.profile.equipment}>{t('Preview workout')} · {w.duration} min</Link></article>}
 <article><h3>{t('Next meal')}</h3><p>{t('Protein remaining')}: {a.proteinLeft} g</p><Link className="secondary-button" to="/nutrition" state={{add:'search'}}>{t('Choose foods')}</Link></article>
 <article><h3>{t('Recovery & habits')}</h3><p>{t('Review your week or build habits with friends.')}</p><Link className="secondary-button" to="/review">{t('{actions}Weekly review', { actions: '' })}</Link> <Link className="secondary-button" to="/family">{t('Shared space')}</Link></article></div></section>
}
