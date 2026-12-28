import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { dailyActions, adaptWorkout } from '../lib/daily'
import { today } from '../lib/dates'
import type { Equipment } from '../types'

export function DailyActions() {
  const { state } = useStore()
  const { t, tc } = useI18n()
  const a = dailyActions(state, today())
  const [minutes, setMinutes] = useState(a.restart ? 20 : [15,20,30,45,60,90].find(n => n >= state.profile.sessionMinutes) ?? 90)
  const [equipment, setEquipment] = useState<Equipment>(state.profile.equipment)
  const preview = a.workout && adaptWorkout(a.workout, state.profile, minutes, equipment)
  return <section className="panel daily-actions dt-actions">
    <h2>{t('Your three actions today')}</h2>
    <div className="action-grid dt-action-grid">
      <div><h3>{t('1 · Training & recovery')}</h3>
        <p>{a.done ? t('Training complete. Make room for recovery.') : a.recovery?.level === 'red' ? t('Recovery is low. Prioritize rest or gentle activity.') : a.restart ? t('{n} days since training. Restart short; no catch-up sessions.', { n: a.gap }) : t('Preview a session for your time and equipment.')}</p>
        {!a.done && <><div className="action-controls"><label>{t('Available time')}<select aria-label={t('Available time')} value={minutes} onChange={e => setMinutes(Number(e.target.value))}>{[15,20,30,45,60,90].map(n => <option key={n} value={n}>{n} min</option>)}</select></label>
        <label>{t('Equipment')}<select aria-label={t('Equipment')} value={equipment} onChange={e => setEquipment(e.target.value as Equipment)}><option value="gym">{t('Gym')}</option><option value="dumbbells">{t('Dumbbells')}</option><option value="bodyweight">{t('Bodyweight (some supports needed)')}</option></select></label></div>
        {preview && <p>{tc(preview.title)} · {preview.duration} min · {preview.exercises.length} {t('exercises')}</p>}
        {state.activeSession ? <Link className="primary-button" to={`/train/${state.activeSession.workoutId}`}>{t('Resume current session')}</Link> : preview?.exercises.length ? <Link className="primary-button" to={`/train/${preview.id}?minutes=${minutes}&equipment=${equipment}`}>{t('Review adapted session')}</Link> : <Link to="/train">{t('Choose a workout')}</Link>}
        <small>{t('Changes this session only; your weekly plan is preserved.')}</small></>}
      </div>
      <div><h3>{t('2 · Fuel your training')}</h3>
        <p>{t('Today: {kcal} kcal and {protein} g protein. Logged {eaten} g; {left} g remaining.', { kcal: a.targets.kcal, protein: a.targets.protein, eaten: Math.round(a.eaten.protein), left: a.proteinLeft })}</p>
        <p>{a.fuel && a.fuel.proteinRatio < .75 ? t('Recent logged protein is low. Include a protein source in your next meal.') : t('Targets reflect training and rest days; remaining amounts use logged meals. Missing training does not automatically reduce your target.')}</p>
        <Link className="secondary-button" to="/nutrition">{t('Log your next meal')}</Link>
      </div>
      <div><h3>{t('3 · Keep your habits')}</h3>
        <p>{t('{n} ml remaining toward your water goal.', { n: a.waterLeft })}</p>
        <Link className="secondary-button" to="/family">{t('Build habits together')}</Link>
      </div>
    </div>
  </section>
}
